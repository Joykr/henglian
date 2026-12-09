import { APP_KIND, APP_VERSION, type ActiveSession, type AppState, type BackupFile, type BodyMetric, type CompletedSession, type DayType, type Exercise, type ExercisePreference, type ExercisePreferenceMap, type ExerciseRecord, type HealthRange, type Mode, type MusclePart, type SessionPhoto, type Settings, type SleepCheckIn, type Template, type WeekFocusChoice, type WeekFocusMap } from "@/lib/types";
import { isValidHeightCm, MAX_BODY_METRICS } from "@/lib/body-metrics";
import { DEFAULT_SLEEP_TARGET, parseClock } from "@/lib/checkins";
import { isCustomExerciseId, MAX_CUSTOM_EXERCISES } from "@/lib/custom-exercises";
import { getExercise } from "@/lib/exercises";
import { isValidDateString } from "@/lib/dates";
import { MAX_HEALTH_RANGES, validateHealthRange } from "@/lib/health-ranges";

const MODES = new Set<Mode>(["travel", "home"]);
const GOALS = new Set(["muscle", "shape", "cut"]);
const EXPERIENCES = new Set(["new", "some", "regular"]);
const FREQUENCIES = new Set([3, 4, 5]);
const CATEGORIES = new Set(["chest", "back", "shoulders", "arms", "legs", "core"]);
const EQUIPMENT = new Set(["bodyweight", "dumbbell"]);
const MUSCLE_PARTS = new Set<MusclePart>(["chest", "back", "shoulders", "glutes", "legs", "arms", "core"]);
const DAY_TYPES = new Set<DayType>(["push", "pull", "legs", "core", "recovery", "custom"]);
const WEEK_FOCUS_CHOICES = new Set<WeekFocusChoice>(["chest", "back", "shoulders", "glutes", "legs", "arms", "core", "conditioning", "rest"]);
const TEMPLATE_MODES = new Set(["travel", "home", "any"]);

export type ParseResult = { ok: true; backup: BackupFile } | { ok: false; errors: string[] };

export function stateToBackup(state: AppState, exportedAt: string): BackupFile {
  return {
    kind: APP_KIND,
    version: APP_VERSION,
    exportedAt,
    updatedAt: state.updatedAt,
    settings: state.settings,
    templates: state.templates,
    sessions: state.sessions,
    checkins: state.checkins,
    healthRanges: state.healthRanges ?? [],
    customExercises: state.customExercises ?? [],
    bodyMetrics: state.bodyMetrics ?? [],
    active: state.active,
  };
}

export function backupToState(backup: BackupFile): AppState {
  const active = backup.active && backup.sessions.some((session) => session.id === backup.active?.id) ? null : backup.active;
  return {
    version: APP_VERSION,
    updatedAt: backup.updatedAt,
    settings: {
      ...backup.settings,
      heightCm: backup.settings.heightCm ?? 0,
    },
    templates: backup.templates,
    sessions: backup.sessions,
    checkins: backup.checkins ?? [],
    healthRanges: backup.healthRanges ?? [],
    customExercises: backup.customExercises ?? [],
    bodyMetrics: backup.bodyMetrics ?? [],
    active,
  };
}

export function parseBackup(raw: string): ParseResult {
  if (raw.length > 2_000_000) return fail(["文件超过 2MB，已拒绝导入。"]);
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return fail(["文件不是有效的 JSON。"]);
  }
  if (!isRecord(data)) return fail(["备份的最外层必须是对象。"]);
  if (hasBadKey(data)) return fail(["备份里包含不允许的字段。"]);
  const errors: string[] = [];
  if (data.kind !== APP_KIND) errors.push("这不是衡练的备份文件。");
  if (data.version !== APP_VERSION) errors.push("备份版本无法识别。请使用当前版本导出的文件。");
  if (!isIso(data.exportedAt)) errors.push("缺少有效的导出时间。");
  if (!isIso(data.updatedAt)) errors.push("缺少有效的更新时间。");
  const customExercises = readCustomExercises(data.customExercises, errors);
  const settings = readSettings(data.settings, errors, customExercises ?? []);
  const templates = readTemplates(data.templates, errors, customExercises ?? []);
  const sessions = readSessions(data.sessions, errors);
  const checkins = readCheckins(data.checkins, errors);
  const healthRanges = readHealthRanges(data.healthRanges, errors);
  const bodyMetrics = readBodyMetrics(data.bodyMetrics, errors);
  const active = readActive(data.active, errors);
  if (errors.length > 0 || !settings || !templates || !sessions || !checkins || !healthRanges || !customExercises || !bodyMetrics || active === undefined) {
    return fail(errors.length > 0 ? errors : ["备份内容不完整。"]);
  }
  const sessionIds = new Set(sessions.map((session) => session.id));
  if (sessionIds.size !== sessions.length) errors.push("训练记录里有重复编号。");
  const templateIds = new Set(templates.map((template) => template.id));
  if (templateIds.size !== templates.length) errors.push("模板里有重复编号。");
  const checkinDates = new Set(checkins.map((item) => item.date));
  if (checkinDates.size !== checkins.length) errors.push("早睡打卡里有重复日期。");
  const healthRangeIds = new Set(healthRanges.map((item) => item.id));
  if (healthRangeIds.size !== healthRanges.length) errors.push("身体记录里有重复编号。");
  const customIds = new Set(customExercises.map((item) => item.id));
  if (customIds.size !== customExercises.length) errors.push("自定义动作里有重复编号。");
  const metricDates = new Set(bodyMetrics.map((item) => item.date));
  if (metricDates.size !== bodyMetrics.length) errors.push("体态指标里有重复日期。");
  if (errors.length > 0) return fail(errors);
  return {
    ok: true,
    backup: {
      kind: APP_KIND,
      version: APP_VERSION,
      exportedAt: data.exportedAt as string,
      updatedAt: data.updatedAt as string,
      settings,
      templates,
      sessions,
      checkins,
      healthRanges,
      customExercises,
      bodyMetrics,
      active,
    },
  };
}

function readSettings(value: unknown, errors: string[], custom: readonly Exercise[] = []): Settings | null {
  if (!isRecord(value) || hasBadKey(value)) {
    errors.push("设置格式不正确。");
    return null;
  }
  if (!isMode(value.mode)) errors.push("默认模式无效。");
  if (!GOALS.has(String(value.goal))) errors.push("训练目标无效。");
  if (!EXPERIENCES.has(String(value.experience))) errors.push("训练经验无效。");
  const frequency = normalizeFrequency(value.frequency);
  if (!frequency) errors.push("每周次数无效。");
  if (typeof value.setupDismissed !== "boolean") errors.push("缺少初始设置状态。");
  const dayOverrides = readModeMap(value.dayOverrides, isValidDateString, "单日模式", errors);
  const weekOverrides = readModeMap(value.weekOverrides, (key) => /^\d{4}-W\d{2}$/.test(key), "单周模式", errors);
  const weekFocus = readWeekFocusMap(value.weekFocus, errors);
  const exercisePrefs = readExercisePrefs(value.exercisePrefs, errors, custom);
  if (!isMode(value.mode) || !isGoal(value.goal) || !isExperience(value.experience) || !frequency || typeof value.setupDismissed !== "boolean" || !dayOverrides || !weekOverrides || !weekFocus || !exercisePrefs) {
    return null;
  }
  return {
    mode: value.mode,
    goal: value.goal,
    experience: value.experience,
    frequency,
    theme: value.theme === "dark" ? "dark" : "light",
    skin: value.skin === "piggy" || value.skin === "obsidian" ? value.skin : "sprout",
    setupDismissed: value.setupDismissed,
    sleepTarget: parseClock(String(value.sleepTarget ?? "")) !== null ? (value.sleepTarget as string) : DEFAULT_SLEEP_TARGET,
    trainingStartedOn: readTrainingStartedOn(value.trainingStartedOn),
    heightCm: readHeightCm(value.heightCm),
    dayOverrides,
    weekOverrides,
    weekFocus,
    exercisePrefs,
  };
}

function readHeightCm(value: unknown): number {
  if (value == null || value === "" || value === 0) return 0;
  if (isValidHeightCm(value)) return value;
  if (typeof value === "number" && Number.isFinite(value)) {
    const rounded = Math.round(value * 10) / 10;
    return isValidHeightCm(rounded) ? rounded : 0;
  }
  return 0;
}

/** 旧备份没有 bodyMetrics 时当作空列表。 */
function readBodyMetrics(value: unknown, errors: string[]): BodyMetric[] | null {
  if (value == null) return [];
  if (!Array.isArray(value)) {
    errors.push("体态指标必须是列表。");
    return null;
  }
  if (value.length > MAX_BODY_METRICS) {
    errors.push(`体态指标超过 ${MAX_BODY_METRICS} 条。`);
    return null;
  }
  const metrics: BodyMetric[] = [];
  for (const item of value) {
    if (!isRecord(item) || hasBadKey(item)) {
      errors.push("有一条体态指标格式不正确。");
      return null;
    }
    if (!isId(item.id) || !isDateKey(item.date) || !isIso(item.createdAt)) {
      errors.push("体态指标的编号或日期无效。");
      return null;
    }
    if (typeof item.note !== "string" || item.note.length > 80) {
      errors.push("体态指标备注无效。");
      return null;
    }
    const heightCm = optionalMetric(item.heightCm, 100, 250);
    const weightKg = optionalMetric(item.weightKg, 25, 300);
    const muscleKg = optionalMetric(item.muscleKg, 10, 120);
    const bodyFatPct = optionalMetric(item.bodyFatPct, 3, 60);
    if (heightCm === false || weightKg === false || muscleKg === false || bodyFatPct === false) {
      errors.push("体态指标数值超出范围。");
      return null;
    }
    if (heightCm == null && weightKg == null && muscleKg == null && bodyFatPct == null) {
      errors.push("体态指标至少要有一项数值。");
      return null;
    }
    metrics.push({
      id: item.id,
      date: item.date,
      heightCm: heightCm ?? undefined,
      weightKg: weightKg ?? undefined,
      muscleKg: muscleKg ?? undefined,
      bodyFatPct: bodyFatPct ?? undefined,
      note: item.note,
      createdAt: item.createdAt,
    });
  }
  return metrics;
}

function optionalMetric(value: unknown, min: number, max: number): number | null | false {
  if (value == null) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) return false;
  const rounded = Math.round(value * 10) / 10;
  if (rounded < min || rounded > max) return false;
  return rounded;
}

/** 旧备份没有训练起点时当作未设置。 */
function readTrainingStartedOn(value: unknown): string {
  if (value == null || value === "") return "";
  if (typeof value === "string" && isValidDateString(value)) return value;
  return "";
}

/** 旧备份没有 exercisePrefs 时当作空对象；只接受已知动作和合法数值。 */
function readExercisePrefs(value: unknown, errors: string[], custom: readonly Exercise[] = []): ExercisePreferenceMap | null {
  if (value == null) return {};
  if (!isRecord(value) || hasBadKey(value) || Object.keys(value).length > 100) {
    errors.push("动作处方设置格式不正确。");
    return null;
  }
  const result: ExercisePreferenceMap = {};
  for (const [id, raw] of Object.entries(value)) {
    if (!getExercise(id, custom) || !isRecord(raw) || hasBadKey(raw)) {
      errors.push("动作处方里有未知动作或格式错误。");
      return null;
    }
    const pref: ExercisePreference = {};
    const ranges: Record<string, [number, number]> = { sets: [1, 8] };
    for (const [key, [min, max]] of Object.entries(ranges)) {
      const field = raw[key];
      if (field == null) continue;
      if (!isInt(field, min, max)) {
        errors.push(`动作处方里的${key}超出范围。`);
        return null;
      }
      pref[key as keyof ExercisePreference] = field;
    }
    if (raw.weightKg != null) {
      if (!isWeight(raw.weightKg)) {
        errors.push("动作处方里的单只哑铃重量超出范围。");
        return null;
      }
      if (getExercise(id, custom)?.equipment === "dumbbell") pref.weightKg = raw.weightKg;
    }
    if (Object.keys(pref).length > 0) result[id] = pref;
  }
  return result;
}

/** 旧备份没有 customExercises 时当作空列表。 */
function readCustomExercises(value: unknown, errors: string[]): Exercise[] | null {
  if (value == null) return [];
  if (!Array.isArray(value)) {
    errors.push("自定义动作必须是列表。");
    return null;
  }
  if (value.length > MAX_CUSTOM_EXERCISES) {
    errors.push(`自定义动作超过 ${MAX_CUSTOM_EXERCISES} 个。`);
    return null;
  }
  const exercises: Exercise[] = [];
  for (const item of value) {
    if (!isRecord(item) || hasBadKey(item)) {
      errors.push("有一条自定义动作格式不正确。");
      return null;
    }
    if (typeof item.id !== "string" || !isCustomExerciseId(item.id) || !isId(item.id)) {
      errors.push("自定义动作编号无效。");
      return null;
    }
    if (typeof item.name !== "string" || item.name.trim().length < 1 || item.name.trim().length > 24) {
      errors.push("自定义动作名称无效。");
      return null;
    }
    if (!CATEGORIES.has(String(item.category)) || !EQUIPMENT.has(String(item.equipment)) || !EXPERIENCES.has(String(item.level))) {
      errors.push(`自定义动作「${item.name}」的分类无效。`);
      return null;
    }
    if (typeof item.howTo !== "string" || item.howTo.length < 1 || item.howTo.length > 240) {
      errors.push(`自定义动作「${item.name}」的说明无效。`);
      return null;
    }
    if (!Array.isArray(item.cues) || !Array.isArray(item.mistakes) || item.cues.length > 6 || item.mistakes.length > 6) {
      errors.push(`自定义动作「${item.name}」的要点格式无效。`);
      return null;
    }
    if (!item.cues.every((cue) => typeof cue === "string" && cue.length > 0 && cue.length <= 60)) {
      errors.push(`自定义动作「${item.name}」的要点无效。`);
      return null;
    }
    if (!item.mistakes.every((mistake) => typeof mistake === "string" && mistake.length > 0 && mistake.length <= 60)) {
      errors.push(`自定义动作「${item.name}」的常见错误无效。`);
      return null;
    }
    if (typeof item.timed !== "boolean" || typeof item.perSide !== "boolean") {
      errors.push(`自定义动作「${item.name}」缺少计时或单侧标记。`);
      return null;
    }
    const reps = readGoalNumbers(item.reps, 1, 40);
    const durationSec = readGoalNumbers(item.durationSec, 10, 600);
    if (!reps || !durationSec) {
      errors.push(`自定义动作「${item.name}」的次数或时长无效。`);
      return null;
    }
    let parts: MusclePart[] | undefined;
    if (item.parts != null) {
      if (!Array.isArray(item.parts) || item.parts.length < 1 || item.parts.length > 3) {
        errors.push(`自定义动作「${item.name}」的部位无效。`);
        return null;
      }
      if (!item.parts.every((part) => typeof part === "string" && MUSCLE_PARTS.has(part as MusclePart))) {
        errors.push(`自定义动作「${item.name}」的部位无效。`);
        return null;
      }
      parts = item.parts as MusclePart[];
    }
    if (item.caution != null && (typeof item.caution !== "string" || item.caution.length > 80)) {
      errors.push(`自定义动作「${item.name}」的注意事项无效。`);
      return null;
    }
    exercises.push({
      id: item.id,
      name: item.name.trim(),
      category: item.category as Exercise["category"],
      equipment: item.equipment as Exercise["equipment"],
      level: item.level as Exercise["level"],
      howTo: item.howTo,
      cues: item.cues as string[],
      mistakes: item.mistakes as string[],
      timed: item.timed,
      perSide: item.perSide,
      reps,
      durationSec,
      caution: typeof item.caution === "string" && item.caution.trim() ? item.caution.trim() : undefined,
      parts,
    });
  }
  return exercises;
}

function readGoalNumbers(value: unknown, min: number, max: number): Record<"muscle" | "shape" | "cut", number> | null {
  if (!isRecord(value) || hasBadKey(value)) return null;
  const muscle = value.muscle;
  const shape = value.shape;
  const cut = value.cut;
  if (!isInt(muscle, min, max) || !isInt(shape, min, max) || !isInt(cut, min, max)) return null;
  return { muscle, shape, cut };
}

/** 旧备份没有 weekFocus 时当作空对象；只接受 ISO 周键和 1-7 的星期键。 */
function readWeekFocusMap(value: unknown, errors: string[]): WeekFocusMap | null {
  if (value == null) return {};
  if (!isRecord(value) || hasBadKey(value)) {
    errors.push("本周部位设置格式不正确。");
    return null;
  }
  const result: WeekFocusMap = {};
  for (const [weekKey, days] of Object.entries(value)) {
    if (!/^\d{4}-W\d{2}$/.test(weekKey) || Object.keys(result).length >= 52) {
      errors.push("本周部位设置里的周编号无效。");
      return null;
    }
    if (!isRecord(days) || hasBadKey(days)) {
      errors.push("本周部位设置里的每日安排格式不正确。");
      return null;
    }
    const choiceMap: Record<string, WeekFocusChoice> = {};
    for (const [weekday, choice] of Object.entries(days)) {
      if (!/^[1-7]$/.test(weekday) || typeof choice !== "string" || !WEEK_FOCUS_CHOICES.has(choice as WeekFocusChoice)) {
        errors.push("本周部位设置里有无效的星期或部位。");
        return null;
      }
      choiceMap[weekday] = choice as WeekFocusChoice;
    }
    if (Object.keys(choiceMap).length > 0) result[weekKey] = choiceMap;
  }
  return result;
}

/** 旧备份没有 healthRanges 字段时当作空列表；同类重叠、跨月超长都按无效处理。 */
function readHealthRanges(value: unknown, errors: string[]): HealthRange[] | null {
  if (value == null) return [];
  if (!Array.isArray(value)) {
    errors.push("身体记录区间必须是列表。");
    return null;
  }
  if (value.length > MAX_HEALTH_RANGES) {
    errors.push(`身体记录区间超过 ${MAX_HEALTH_RANGES} 条。`);
    return null;
  }
  const ranges: HealthRange[] = [];
  for (const item of value) {
    if (!isRecord(item) || hasBadKey(item)) {
      errors.push("有一条身体记录区间格式不正确。");
      return null;
    }
    const range = item as unknown as HealthRange;
    const problems = validateHealthRange(range, ranges);
    if (problems.length > 0 || !isDateKey(range.start) || !isDateKey(range.end)) {
      errors.push(`身体记录区间无效：${problems[0] ?? "日期格式不正确"}`);
      return null;
    }
    ranges.push({
      id: range.id,
      kind: range.kind,
      start: range.start,
      end: range.end,
      note: range.note,
      createdAt: range.createdAt,
    });
  }
  return ranges;
}

/** 旧备份没有 checkins 字段时，当作空列表，保持兼容。 */
function readCheckins(value: unknown, errors: string[]): SleepCheckIn[] | null {
  if (value == null) return [];
  if (!Array.isArray(value)) {
    errors.push("早睡打卡必须是列表。");
    return null;
  }
  if (value.length > 1000) {
    errors.push("早睡打卡超过 1000 条。");
    return null;
  }
  const checkins: SleepCheckIn[] = [];
  for (const item of value) {
    if (!isRecord(item) || hasBadKey(item)) {
      errors.push("有一条早睡打卡格式不正确。");
      return null;
    }
    if (!isId(item.id) || !isDateKey(item.date)) {
      errors.push("早睡打卡的编号或日期无效。");
      return null;
    }
    if (parseClock(String(item.bedtime)) === null || parseClock(String(item.target)) === null) {
      errors.push("早睡打卡的时间无效。");
      return null;
    }
    if (typeof item.note !== "string" || item.note.length > 100 || !isIso(item.createdAt)) {
      errors.push("早睡打卡的备注或时间无效。");
      return null;
    }
    checkins.push({
      id: item.id,
      date: item.date,
      bedtime: item.bedtime as string,
      target: item.target as string,
      note: item.note,
      createdAt: item.createdAt,
    });
  }
  return checkins;
}

function readTemplates(value: unknown, errors: string[], custom: readonly Exercise[] = []): Template[] | null {
  if (!Array.isArray(value)) {
    errors.push("模板必须是列表。");
    return null;
  }
  if (value.length > 100) {
    errors.push("模板数量超过 100 个。");
    return null;
  }
  const templates: Template[] = [];
  for (const item of value) {
    const template = readTemplate(item, errors, custom);
    if (template) templates.push(template);
  }
  return templates.length === value.length ? templates : null;
}

function readTemplate(value: unknown, errors: string[], custom: readonly Exercise[] = []): Template | null {
  if (!isRecord(value) || hasBadKey(value)) {
    errors.push("有一条模板格式不正确。");
    return null;
  }
  if (!isId(value.id) || typeof value.name !== "string" || value.name.trim().length === 0 || value.name.trim().length > 30) {
    errors.push("模板名称或编号无效。");
    return null;
  }
  if (!TEMPLATE_MODES.has(String(value.mode)) || !DAY_TYPES.has(value.dayType as DayType)) {
    errors.push(`模板「${value.name}」的模式或类型无效。`);
    return null;
  }
  if (!isIso(value.createdAt) || !isIso(value.updatedAt) || !Array.isArray(value.exercises)) {
    errors.push(`模板「${value.name}」缺少时间或动作列表。`);
    return null;
  }
  if (value.exercises.length < 1 || value.exercises.length > 12) {
    errors.push(`模板「${value.name}」的动作数量需要在 1 到 12 之间。`);
    return null;
  }
  const exercises = [];
  for (const entry of value.exercises) {
    if (!isRecord(entry) || hasBadKey(entry) || !isId(entry.instanceId) || typeof entry.exerciseId !== "string" || !getExercise(entry.exerciseId, custom)) {
      errors.push(`模板「${value.name}」包含动作库中没有的动作。`);
      return null;
    }
    if (!isInt(entry.sets, 1, 8) || !isInt(entry.restSec, 15, 180)) {
      errors.push(`模板「${value.name}」的组数或休息无效。`);
      return null;
    }
    const exercise = getExercise(entry.exerciseId, custom)!;
    if (exercise.timed) {
      if (!isInt(entry.durationSec, 10, 600)) {
        errors.push(`模板「${value.name}」里${exercise.name}的时长无效。`);
        return null;
      }
    } else if (!isInt(entry.reps, 1, 40)) {
      errors.push(`模板「${value.name}」里${exercise.name}的次数无效。`);
      return null;
    }
    if (entry.weightKg != null && !isWeight(entry.weightKg)) {
      errors.push(`模板「${value.name}」里${exercise.name}的重量无效。`);
      return null;
    }
    if (value.mode === "travel" && exercise.equipment === "dumbbell") {
      errors.push("出差版模板不能包含哑铃动作。");
      return null;
    }
    exercises.push({
      instanceId: entry.instanceId,
      exerciseId: entry.exerciseId,
      sets: entry.sets as number,
      reps: exercise.timed ? undefined : (entry.reps as number),
      durationSec: exercise.timed ? (entry.durationSec as number) : undefined,
      restSec: entry.restSec as number,
      weightKg: entry.weightKg == null ? undefined : (entry.weightKg as number),
    });
  }
  return {
    id: value.id,
    name: value.name.trim(),
    mode: value.mode as Template["mode"],
    dayType: value.dayType as DayType,
    exercises,
    createdAt: value.createdAt as string,
    updatedAt: value.updatedAt as string,
  };
}

function readSessions(value: unknown, errors: string[]): CompletedSession[] | null {
  if (!Array.isArray(value)) {
    errors.push("训练记录必须是列表。");
    return null;
  }
  if (value.length > 500) {
    errors.push("训练记录超过 500 条。");
    return null;
  }
  const sessions: CompletedSession[] = [];
  for (const item of value) {
    const session = readSession(item, errors);
    if (session) sessions.push(session);
  }
  return sessions.length === value.length ? sessions : null;
}

function readSession(value: unknown, errors: string[]): CompletedSession | null {
  if (!isRecord(value) || hasBadKey(value)) {
    errors.push("有一条训练记录格式不正确。");
    return null;
  }
  if (!isId(value.id)) {
    errors.push("有一条训练记录缺少编号。");
    return null;
  }
  if (typeof value.isSample !== "boolean") {
    errors.push("训练记录必须标明它是不是示例。");
    return null;
  }
  if (!isDateKey(value.date) || !isIso(value.startedAt) || !isIso(value.completedAt)) {
    errors.push("训练记录的日期或时间无效。");
    return null;
  }
  if (typeof value.elapsedMs !== "number" || !Number.isInteger(value.elapsedMs) || value.elapsedMs < 0 || value.elapsedMs > 8 * 60 * 60 * 1000) {
    errors.push("训练时长无效。");
    return null;
  }
  if (!isMode(value.mode) || !GOALS.has(String(value.goal)) || !DAY_TYPES.has(value.dayType as DayType)) {
    errors.push("训练记录的模式或目标无效。");
    return null;
  }
  if (typeof value.name !== "string" || value.name.length < 1 || value.name.length > 40) {
    errors.push("训练记录名称无效。");
    return null;
  }
  if (typeof value.notes !== "string" || value.notes.length > 200) {
    errors.push("训练备注无效。");
    return null;
  }
  if (value.templateId != null && !isId(value.templateId)) {
    errors.push("训练记录关联的模板编号无效。");
    return null;
  }
  const exercises = readExerciseRecords(value.exercises, errors);
  if (!exercises) return null;
  const photos = readSessionPhotos(value.photos, errors);
  if (photos === undefined) return null;
  return {
    id: value.id,
    startedAt: value.startedAt,
    completedAt: value.completedAt,
    elapsedMs: value.elapsedMs,
    date: value.date,
    mode: value.mode,
    goal: value.goal as CompletedSession["goal"],
    dayType: value.dayType as DayType,
    name: value.name,
    templateId: value.templateId as string | undefined,
    notes: value.notes,
    exercises,
    ...(photos.length > 0 ? { photos } : {}),
    isSample: value.isSample,
  };
}

/** 旧备份没有 photos 时当作空数组；格式错误返回 undefined。 */
function readSessionPhotos(value: unknown, errors: string[]): SessionPhoto[] | undefined {
  if (value == null) return [];
  if (!Array.isArray(value)) {
    errors.push("训练图片必须是列表。");
    return undefined;
  }
  if (value.length > 6) {
    errors.push("一条训练最多 6 张图片。");
    return undefined;
  }
  const photos: SessionPhoto[] = [];
  for (const item of value) {
    if (!isRecord(item) || hasBadKey(item) || !isId(item.id) || typeof item.path !== "string" || item.path.length < 3 || item.path.length > 240 || !isIso(item.createdAt)) {
      errors.push("训练图片格式无效。");
      return undefined;
    }
    if (item.path.includes("..") || item.path.startsWith("/")) {
      errors.push("训练图片路径无效。");
      return undefined;
    }
    photos.push({ id: item.id, path: item.path, createdAt: item.createdAt });
  }
  return photos;
}

function readActive(value: unknown, errors: string[]): ActiveSession | null | undefined {
  if (value == null) return null;
  if (!isRecord(value) || hasBadKey(value)) {
    errors.push("进行中的训练格式不正确。");
    return undefined;
  }
  if (!isId(value.id) || (value.status !== "running" && value.status !== "paused")) {
    errors.push("进行中的训练状态无效。");
    return undefined;
  }
  if (!isDateKey(value.date) || !isIso(value.startedAt)) {
    errors.push("进行中的训练时间无效。");
    return undefined;
  }
  if (!Array.isArray(value.segments) || value.segments.length < 1 || value.segments.length > 40) {
    errors.push("进行中的训练计时无效。");
    return undefined;
  }
  const segments = [];
  for (const segment of value.segments) {
    if (!isRecord(segment) || !isIso(segment.start) || (segment.end != null && !isIso(segment.end))) {
      errors.push("进行中的训练计时无效。");
      return undefined;
    }
    segments.push({ start: segment.start as string, end: segment.end as string | undefined });
  }
  if (!isMode(value.mode) || !GOALS.has(String(value.goal)) || !DAY_TYPES.has(value.dayType as DayType)) {
    errors.push("进行中的训练模式无效。");
    return undefined;
  }
  if (typeof value.name !== "string" || typeof value.notes !== "string" || value.notes.length > 200) {
    errors.push("进行中的训练名称或备注无效。");
    return undefined;
  }
  const exercises = readExerciseRecords(value.exercises, errors);
  if (!exercises) return undefined;
  return {
    id: value.id,
    status: value.status,
    segments,
    startedAt: value.startedAt,
    date: value.date,
    mode: value.mode,
    goal: value.goal as ActiveSession["goal"],
    dayType: value.dayType as DayType,
    name: value.name,
    templateId: isId(value.templateId) ? value.templateId : undefined,
    notes: value.notes,
    exercises,
  };
}

function readExerciseRecords(value: unknown, errors: string[]): ExerciseRecord[] | null {
  if (!Array.isArray(value) || value.length > 12) {
    errors.push("每条训练最多 12 个动作。");
    return null;
  }
  const exercises: ExerciseRecord[] = [];
  for (const item of value) {
    if (!isRecord(item) || hasBadKey(item) || !isId(item.instanceId) || typeof item.exerciseId !== "string" || typeof item.name !== "string" || item.name.length < 1) {
      errors.push("动作记录不完整。");
      return null;
    }
    if (!CATEGORIES.has(String(item.category)) || !EQUIPMENT.has(String(item.equipment))) {
      errors.push(`动作「${item.name}」的分类无效。`);
      return null;
    }
    if (typeof item.howTo !== "string" || !Array.isArray(item.cues) || !Array.isArray(item.mistakes)) {
      errors.push(`动作「${item.name}」的讲解不完整。`);
      return null;
    }
    if (typeof item.timed !== "boolean" || typeof item.perSide !== "boolean" || !isInt(item.restSec, 10, 300)) {
      errors.push(`动作「${item.name}」的组间信息无效。`);
      return null;
    }
    if (!Array.isArray(item.sets) || item.sets.length < 1 || item.sets.length > 8) {
      errors.push(`动作「${item.name}」的组数无效。`);
      return null;
    }
    const sets = [];
    for (const set of item.sets) {
      if (!isRecord(set) || !isId(set.id) || typeof set.done !== "boolean") {
        errors.push(`动作「${item.name}」有一组记录无效。`);
        return null;
      }
      if (set.actualReps != null && !isInt(set.actualReps, 0, 100)) return invalidSet(errors, item.name);
      if (set.targetReps != null && !isInt(set.targetReps, 1, 40)) return invalidSet(errors, item.name);
      if (set.actualSec != null && !isInt(set.actualSec, 0, 600)) return invalidSet(errors, item.name);
      if (set.targetSec != null && !isInt(set.targetSec, 10, 600)) return invalidSet(errors, item.name);
      if (set.weightKg != null && !isWeight(set.weightKg)) return invalidSet(errors, item.name);
      sets.push({
        id: set.id as string,
        done: set.done,
        targetReps: set.targetReps as number | undefined,
        targetSec: set.targetSec as number | undefined,
        actualReps: set.actualReps as number | undefined,
        actualSec: set.actualSec as number | undefined,
        weightKg: set.weightKg as number | undefined,
      });
    }
    exercises.push({
      instanceId: item.instanceId,
      exerciseId: item.exerciseId,
      name: item.name,
      category: item.category as ExerciseRecord["category"],
      equipment: item.equipment as ExerciseRecord["equipment"],
      howTo: item.howTo,
      cues: item.cues.filter((cue): cue is string => typeof cue === "string").slice(0, 8),
      mistakes: item.mistakes.filter((mistake): mistake is string => typeof mistake === "string").slice(0, 8),
      caution: typeof item.caution === "string" ? item.caution : undefined,
      timed: item.timed,
      perSide: item.perSide,
      restSec: item.restSec as number,
      sets,
    });
  }
  return exercises;
}

function invalidSet(errors: string[], name: unknown): null {
  errors.push(`动作「${String(name)}」有一组次数、时长或重量超出范围。`);
  return null;
}

function readModeMap(
  value: unknown,
  keyOk: (key: string) => boolean,
  label: string,
  errors: string[],
): Record<string, Mode> | null {
  if (!isRecord(value) || hasBadKey(value)) {
    errors.push(`${label}格式不正确。`);
    return null;
  }
  const result: Record<string, Mode> = {};
  for (const [key, mode] of Object.entries(value)) {
    if (!keyOk(key) || !isMode(mode)) {
      errors.push(`${label}里有无效项目。`);
      return null;
    }
    result[key] = mode;
  }
  return result;
}

function fail(errors: string[]): ParseResult {
  return { ok: false, errors: [...new Set(errors)] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasBadKey(value: Record<string, unknown>): boolean {
  return Object.keys(value).some((key) => key === "__proto__" || key === "constructor" || key === "prototype");
}

function isMode(value: unknown): value is Mode {
  return typeof value === "string" && MODES.has(value as Mode);
}

function isGoal(value: unknown): value is Settings["goal"] {
  return typeof value === "string" && GOALS.has(value);
}

function isExperience(value: unknown): value is Settings["experience"] {
  return typeof value === "string" && EXPERIENCES.has(value);
}

function isFrequency(value: unknown): value is Settings["frequency"] {
  return typeof value === "number" && FREQUENCIES.has(value);
}

function normalizeFrequency(value: unknown): Settings["frequency"] | null {
  if (value === 2) return 3;
  return isFrequency(value) ? value : null;
}

function isDateKey(value: unknown): value is string {
  return typeof value === "string" && isValidDateString(value);
}

function isId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(value);
}

function isIso(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function isInt(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

function isWeight(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 50;
}
