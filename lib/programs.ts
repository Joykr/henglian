import {
  BODYWEIGHT_BACK_LIMIT,
  DAY_LABEL,
  FREQUENCY_DETAIL,
  GOAL_SUMMARY,
  MODE_LABEL,
  NO_SPOT_REDUCTION,
} from "@/lib/copy";
import { datesInIsoWeek, formatLocalDate, isoWeekKey, weekdayMon1 } from "@/lib/dates";
import { getExercise } from "@/lib/exercises";
import { resolveMode } from "@/lib/mode";
import type { CompletedSession, DayType, Exercise, ExercisePreferenceMap, Experience, Frequency, Goal, Mode, PlannedExercise, Settings } from "@/lib/types";

interface Slot {
  weekday: number;
  dayType: DayType;
  lighter?: boolean;
  focus?: SessionFocus;
  label?: string;
}

export const WEEK_PLAN: Record<Frequency, Slot[]> = {
  3: [
    { weekday: 1, dayType: "push" },
    { weekday: 3, dayType: "pull" },
    { weekday: 5, dayType: "legs" },
  ],
  4: [
    { weekday: 1, dayType: "pull", focus: "back", label: "背" },
    { weekday: 2, dayType: "legs", label: "臀腿" },
    { weekday: 4, dayType: "push", label: "胸 + 肩" },
    { weekday: 6, dayType: "legs", label: "臀腿" },
  ],
  5: [
    { weekday: 1, dayType: "push" },
    { weekday: 2, dayType: "pull" },
    { weekday: 3, dayType: "legs" },
    { weekday: 5, dayType: "push", lighter: true },
    { weekday: 6, dayType: "core" },
  ],
};

const PUSH: Record<Mode, Record<Experience, string[]>> = {
  travel: {
    new: ["bw-pushup-knee", "bw-wall-slide", "bw-floor-skull", "bw-plank"],
    some: ["bw-pushup", "bw-pushup-wide", "bw-floor-skull", "bw-plank"],
    regular: ["bw-pushup", "bw-pushup-wide", "bw-pike", "bw-pushup-diamond", "bw-side-plank"],
  },
  home: {
    new: ["db-floor-press", "db-lateral", "db-overhead-ext", "bw-plank"],
    some: ["db-floor-press", "db-floor-fly", "db-shoulder-press", "db-overhead-ext", "bw-plank"],
    regular: ["db-floor-press", "db-floor-fly", "db-shoulder-press", "db-lateral", "db-overhead-ext", "bw-side-plank"],
  },
};

const PULL: Record<Mode, Record<Experience, string[]>> = {
  travel: {
    new: ["bw-prone-y", "bw-prone-w", "bw-scap", "bw-bird-dog", "bw-towel-curl"],
    some: ["bw-superman", "bw-prone-t", "bw-bird-dog", "bw-towel-curl", "bw-dead-bug"],
    regular: ["bw-superman", "bw-prone-y", "bw-prone-t", "bw-scap", "bw-towel-curl", "bw-bird-dog"],
  },
  home: {
    new: ["db-one-arm-row", "db-rear-delt", "db-hammer", "bw-bird-dog"],
    some: ["db-one-arm-row", "db-bent-row", "db-rear-delt", "db-curl", "bw-dead-bug"],
    regular: ["db-one-arm-row", "db-bent-row", "db-pullover", "db-rear-delt", "db-curl", "bw-bird-dog"],
  },
};

const LEGS: Record<Mode, Record<Experience, string[]>> = {
  travel: {
    new: ["bw-squat", "bw-glute-bridge", "bw-reverse-lunge", "bw-dead-bug", "bw-calf"],
    some: ["bw-squat", "bw-reverse-lunge", "bw-single-bridge", "bw-dead-bug", "bw-side-plank"],
    regular: ["bw-squat", "bw-reverse-lunge", "bw-single-bridge", "bw-clamshell", "bw-dead-bug", "bw-plank"],
  },
  home: {
    new: ["db-goblet", "db-hip-thrust", "db-rdl", "bw-dead-bug"],
    some: ["db-goblet", "db-rdl", "db-lunge", "db-hip-thrust", "bw-dead-bug"],
    regular: ["db-goblet", "db-rdl", "db-lunge", "db-single-rdl", "db-hip-thrust", "bw-side-plank"],
  },
};

const CORE: Record<Mode, Record<Experience, string[]>> = {
  travel: {
    new: ["bw-dead-bug", "bw-bird-dog", "bw-glute-bridge", "bw-plank"],
    some: ["bw-dead-bug", "bw-bird-dog", "bw-side-plank", "bw-curl-up", "bw-glute-bridge"],
    regular: ["bw-dead-bug", "bw-bird-dog", "bw-side-plank", "bw-curl-up", "bw-single-bridge", "bw-plank"],
  },
  home: {
    new: ["bw-dead-bug", "bw-bird-dog", "db-hip-thrust", "bw-plank"],
    some: ["bw-dead-bug", "bw-bird-dog", "bw-side-plank", "bw-curl-up", "db-hip-thrust"],
    regular: ["bw-dead-bug", "bw-bird-dog", "bw-side-plank", "bw-curl-up", "db-hip-thrust", "bw-plank"],
  },
};

const RECOVERY = ["bw-breathing", "bw-bird-dog", "bw-glute-bridge", "bw-wall-slide"];

export interface DayPlan {
  date: string;
  weekday: number;
  mode: Mode;
  modeSource: ReturnType<typeof resolveMode>["source"];
  goal: Goal;
  experience: Experience;
  frequency: Frequency;
  kind: "train" | "rest";
  dayType: DayType;
  lighter: boolean;
  title: string;
  summary: string;
  notes: string[];
  exercises: PlannedExercise[];
  estimatedMin: number;
}

export function scheduledSlot(date: Date, frequency: Frequency): Slot | null {
  const weekday = weekdayMon1(date);
  return WEEK_PLAN[frequency].find((slot) => slot.weekday === weekday) ?? null;
}

const CYCLE: DayType[] = ["push", "pull", "legs"];

export function nextCycleType(sessions: CompletedSession[]): DayType {
  const last = [...sessions]
    .filter((session) => !session.isSample && CYCLE.includes(session.dayType))
    .sort((a, b) => a.completedAt.localeCompare(b.completedAt))
    .at(-1);
  if (!last) return "push";
  const index = CYCLE.indexOf(last.dayType);
  return CYCLE[(index + 1) % CYCLE.length];
}

export function nextTrainDayType(date: Date, frequency: Frequency, sessions: CompletedSession[] = []): DayType {
  void date;
  void frequency;
  return nextCycleType(sessions);
}

export function prescribe(
  exerciseId: string,
  goal: Goal,
  experience: Experience,
  role: "main" | "assist",
  custom: readonly Exercise[] = [],
): PlannedExercise {
  void role;
  const exercise = getExercise(exerciseId, custom);
  if (!exercise) throw new Error(`未知动作 ${exerciseId}`);
  const sets = goal === "shape" && experience === "new" ? 3 : 4;
  const restSec = goal === "muscle" ? 90 : goal === "shape" ? 60 : 45;
  if (exercise.timed) {
    return { exerciseId, sets: Math.min(sets, 3), durationSec: exercise.durationSec[goal], restSec, role };
  }
  if (exercise.reps.muscle <= 6) {
    return { exerciseId, sets: Math.min(sets, 3), reps: exercise.reps[goal], restSec, role };
  }
  const reps = goal === "muscle" ? 10 : goal === "shape" ? 12 : 16;
  return { exerciseId, sets, reps, restSec, role };
}

/** 把用户保存的动作处方覆盖到推荐计划上。单只重量只对哑铃动作生效。 */
export function withExercisePrefs(
  exercises: PlannedExercise[],
  prefs?: ExercisePreferenceMap,
  custom: readonly Exercise[] = [],
): PlannedExercise[] {
  if (!prefs || Object.keys(prefs).length === 0) return exercises;
  return exercises.map((item) => {
    const pref = prefs[item.exerciseId];
    if (!pref) return item;
    const next: PlannedExercise = { ...item };
    if (pref.sets != null) next.sets = pref.sets;
    if (pref.weightKg != null && getExercise(item.exerciseId, custom)?.equipment === "dumbbell") next.weightKg = pref.weightKg;
    return next;
  });
}

export function estimateMinutes(exercises: PlannedExercise[], custom: readonly Exercise[] = []): number {
  let seconds = 0;
  for (const item of exercises) {
    const exercise = getExercise(item.exerciseId, custom);
    const sides = exercise?.perSide ? 2 : 1;
    const work = (item.durationSec ?? (item.reps ?? 10) * 3) * sides;
    seconds += item.sets * work + Math.max(0, item.sets - 1) * item.restSec + 40;
  }
  return Math.max(8, Math.round(seconds / 60));
}

function idsFor(dayType: DayType, mode: Mode, experience: Experience): string[] {
  if (dayType === "push") return PUSH[mode][experience];
  if (dayType === "pull") return PULL[mode][experience];
  if (dayType === "legs") return LEGS[mode][experience];
  if (dayType === "core") return CORE[mode][experience];
  return RECOVERY;
}

function datesInWeek(date: Date): string[] {
  return datesInIsoWeek(date);
}

export function buildWorkout(settings: Settings, date: Date, dayType: DayType, lighter = false, labelOverride?: string): DayPlan {
  const resolved = resolveMode(settings, date);
  let ids = idsFor(dayType, resolved.mode, settings.experience);
  if (lighter) ids = ids.slice(0, 4);

  const recommended = ids.map((id, index) => {
    if (dayType === "recovery") {
      const exercise = getExercise(id);
      if (!exercise) throw new Error(id);
      return {
        exerciseId: id,
        sets: 2,
        restSec: 20,
        role: index === 0 ? "main" : "assist",
        ...(exercise.timed ? { durationSec: exercise.durationSec.shape } : { reps: exercise.reps.shape }),
      } satisfies PlannedExercise;
    }
    const planned = prescribe(id, settings.goal, settings.experience, index === 0 ? "main" : "assist");
    if (lighter) return { ...planned, sets: Math.min(planned.sets, 3) };
    return planned;
  });
  if (settings.goal === "cut" && dayType !== "recovery") {
    recommended.push({ exerciseId: "bw-march", sets: 1, durationSec: 480, restSec: 30, role: "assist" });
  }
  const exercises = withExercisePrefs(recommended, settings.exercisePrefs);

  const notes: string[] = [];
  if (dayType === "recovery") {
    notes.push("恢复日只做很轻的呼吸、髋和肩胛活动。它不是补一组大重量的机会。");
  }
  if (dayType === "pull" && resolved.mode === "travel") notes.push(BODYWEIGHT_BACK_LIMIT);
  if (dayType === "pull" && resolved.mode === "home") {
    notes.push("哑铃划船能训练背部，但活动范围和垂直拉力仍不同于引体向上。重量以躯干能保持稳定为准。");
  }
  if (resolved.mode === "home" && dayType !== "recovery") {
    notes.push("重量按单只哑铃填写。左右重量不同时，记较轻的一侧，并在备注里说明。");
  }
  notes.push("组数和单只哑铃重量可以在今日页直接改；次数与组间休息沿用推荐值。它们不是对所有人的硬性处方。");
  if (settings.frequency === 5) notes.push(FREQUENCY_DETAIL[5]);
  if (settings.goal === "cut" && dayType !== "recovery") {
    notes.push("减脂建议在力量课后追加约 8–10 分钟低冲击活动。最后的原地踏步可以删除，或改成出门走路。");
  }
  if (lighter) notes.push("这是本周第二次推，份量略少。肩或肘发紧就再减一组。");
  if (settings.goal === "cut") notes.push(NO_SPOT_REDUCTION);
  notes.push("感到的应是肌肉在用力。出现尖锐疼痛、关节刺痛或麻木，就停止这个动作。");

  const title = `${labelOverride ?? DAY_LABEL[dayType]} · ${MODE_LABEL[resolved.mode]}`;
  return {
    date: formatLocalDate(date),
    weekday: weekdayMon1(date),
    mode: resolved.mode,
    modeSource: resolved.source,
    goal: settings.goal,
    experience: settings.experience,
    frequency: settings.frequency,
    kind: "train",
    dayType,
    lighter,
    title,
    summary: dayType === "recovery" ? "大约 8–12 分钟的轻活动，用来活动髋、肩胛和呼吸。" : GOAL_SUMMARY[settings.goal],
    notes,
    exercises,
    estimatedMin: estimateMinutes(exercises),
  };
}

export function countTrainingDays(sessions: CompletedSession[], dates: string[]): number {
  const trained = new Set(
    sessions.filter((session) => !session.isSample && session.dayType !== "recovery").map((session) => session.date),
  );
  return dates.filter((date) => trained.has(date)).length;
}

export function getDayPlan(settings: Settings, date: Date, sessions: CompletedSession[] = []): DayPlan {
  const todayKey = formatLocalDate(date);
  const weekDates = datesInWeek(date);
  const trainedToday = sessions.some((session) => !session.isSample && session.date === todayKey && session.dayType !== "recovery");
  const weekCount = countTrainingDays(sessions, weekDates);
  const next = nextCycleType(sessions.filter((session) => session.date < todayKey || session.date === todayKey));
  const goalMet = weekCount >= settings.frequency;
  if (goalMet || trainedToday) {
    const resolved = resolveMode(settings, date);
    return {
      date: todayKey,
      weekday: weekdayMon1(date),
      mode: resolved.mode,
      modeSource: resolved.source,
      goal: settings.goal,
      experience: settings.experience,
      frequency: settings.frequency,
      kind: "rest",
      dayType: "recovery",
      lighter: false,
      title: trainedToday ? "今天已经练过" : "本周目标已完成",
      summary: trainedToday
        ? "今天已有真实训练。下一次仍按推、拉、腿往下接，切换出差或居家不会把周期重置。"
        : `本周真实训练已有 ${weekCount} 天，达到每周 ${settings.frequency} 天的目标。`,
      notes: [
        `下一次力量训练建议是${DAY_LABEL[next]}。`,
        "恢复不是惩罚。如果仍想练，可以开始下一次，它会单独保存。",
      ],
      exercises: [],
      estimatedMin: 0,
    };
  }
  const plan = buildWorkout(settings, date, next, false);
  const streak = consecutiveRealDays(sessions, formatLocalDate(date));
  if (streak >= 3) {
    plan.notes = [
      "最近已经连续训练多天。如果睡眠差或关节发紧，把今天改成恢复更稳妥。",
      ...plan.notes,
    ];
  }
  return plan;
}

export function consecutiveRealDays(sessions: CompletedSession[], today: string): number {
  const days = new Set(sessions.filter((session) => !session.isSample).map((session) => session.date));
  let cursor = days.has(today) ? parseDate(today) : addLocal(parseDate(today), -1);
  let count = 0;
  while (days.has(formatLocalDate(cursor)) && count < 14) {
    count += 1;
    cursor = addLocal(cursor, -1);
  }
  return count;
}

function parseDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addLocal(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export interface WeekCell {
  date: string;
  weekday: number;
  kind: "train" | "rest";
  dayType: DayType | null;
  focus: SessionFocus | null;
  label: string;
  isToday: boolean;
}

export function weekOverview(settings: Settings, today: Date, sessions: CompletedSession[] = []): WeekCell[] {
  const weekday = weekdayMon1(today);
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (weekday - 1));
  const todayKey = formatLocalDate(today);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index);
    const key = formatLocalDate(date);
    const done = sessions.find((session) => !session.isSample && session.date === key && session.dayType !== "recovery");
    const isToday = key === todayKey;
    if (done) {
      return { date: key, weekday: index + 1, kind: "train" as const, dayType: done.dayType, focus: null, label: DAY_LABEL[done.dayType], isToday };
    }
    if (isToday) {
      const plan = getDayPlan(settings, today, sessions);
      return {
        date: key,
        weekday: index + 1,
        kind: plan.kind,
        dayType: plan.kind === "train" ? plan.dayType : null,
        focus: null,
        label: plan.kind === "train" ? DAY_LABEL[plan.dayType] : "恢复",
        isToday,
      };
    }
    return { date: key, weekday: index + 1, kind: "rest" as const, dayType: null, focus: null, label: key < todayKey ? "未练" : "待安排", isToday };
  });
}

export const WEEKDAY_LABELS = ["一", "二", "三", "四", "五", "六", "日"];

export type SessionFocus = "chest" | "back" | "shoulders" | "glutes" | "legs" | "arms" | "core" | "conditioning";

export const FOCUS_ORDER: SessionFocus[] = ["chest", "back", "shoulders", "glutes", "legs", "arms", "core", "conditioning"];

export const FOCUS_LABEL: Record<SessionFocus, string> = {
  chest: "练胸",
  back: "练背",
  shoulders: "练肩",
  glutes: "练臀",
  legs: "练腿",
  arms: "练手臂",
  core: "练核心",
  conditioning: "全身燃脂",
};

const FOCUS_IDS: Record<SessionFocus, Record<Mode, string[]>> = {
  chest: {
    travel: ["bw-pushup", "bw-pushup-wide", "bw-pushup-knee", "bw-pushup-diamond", "bw-plank"],
    home: ["db-floor-press", "db-floor-fly", "bw-pushup", "bw-pushup-wide", "bw-plank"],
  },
  back: {
    travel: ["bw-superman", "bw-prone-y", "bw-prone-t", "bw-prone-w", "bw-scap", "bw-bird-dog", "bw-seated-back-ext"],
    home: ["db-one-arm-row", "db-bent-row", "db-rear-delt", "db-pullover", "bw-bird-dog", "db-fly-bent"],
  },
  shoulders: {
    travel: ["bw-wall-slide", "bw-prone-t", "bw-prone-y", "bw-plank", "bw-pike"],
    home: ["db-shoulder-press", "db-lateral", "db-rear-delt", "bw-wall-slide"],
  },
  arms: {
    travel: ["bw-pushup-diamond", "bw-floor-skull", "bw-towel-curl", "bw-plank", "bw-standing-arm-ext"],
    home: ["db-curl", "db-hammer", "db-overhead-ext", "bw-floor-skull", "db-curl-stand"],
  },
  legs: {
    travel: ["bw-squat", "bw-reverse-lunge", "bw-wall-sit", "bw-calf", "bw-dead-bug"],
    home: ["db-goblet", "db-rdl", "db-lunge", "bw-squat", "bw-calf"],
  },
  glutes: {
    travel: ["bw-glute-bridge", "bw-single-bridge", "bw-reverse-lunge", "bw-squat", "bw-clamshell"],
    home: ["db-hip-thrust", "db-rdl", "db-lunge", "bw-glute-bridge", "bw-clamshell"],
  },
  core: {
    travel: ["bw-dead-bug", "bw-plank", "bw-side-plank", "bw-bird-dog", "bw-curl-up"],
    home: ["bw-dead-bug", "bw-plank", "bw-side-plank", "bw-bird-dog", "bw-curl-up"],
  },
  conditioning: {
    travel: ["bw-march", "bw-squat", "bw-reverse-lunge", "bw-glute-bridge", "bw-dead-bug", "bw-calf"],
    home: ["bw-march", "db-goblet", "db-lunge", "bw-glute-bridge", "bw-dead-bug", "bw-calf"],
  },
};

export function isSessionFocus(value: string): value is SessionFocus {
  return FOCUS_ORDER.includes(value as SessionFocus);
}

export function recommendedWeek(settings: Settings, today: Date): WeekCell[] {
  const weekday = weekdayMon1(today);
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (weekday - 1));
  const todayKey = formatLocalDate(today);
  const weekKey = isoWeekKey(today);
  const overrides = settings.weekFocus?.[weekKey] ?? {};
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index);
    const dateKey = formatLocalDate(date);
    const isToday = dateKey === todayKey;
    const custom = overrides[String(index + 1)];
    if (custom === "rest") {
      return { date: dateKey, weekday: index + 1, kind: "rest" as const, dayType: null, focus: null, label: "恢复", isToday };
    }
    if (custom && isSessionFocus(custom)) {
      return { date: dateKey, weekday: index + 1, kind: "train" as const, dayType: "custom", focus: custom, label: FOCUS_LABEL[custom], isToday };
    }
    const slot = WEEK_PLAN[settings.frequency].find((item) => item.weekday === index + 1) ?? null;
    return {
      date: dateKey,
      weekday: index + 1,
      kind: slot ? "train" : "rest",
      dayType: slot?.dayType ?? null,
      focus: slot?.focus ?? null,
      label: slot ? (slot.label ?? DAY_LABEL[slot.dayType]) : "恢复",
      isToday,
    };
  });
}

export function buildFocusPlan(settings: Settings, date: Date, focus: SessionFocus): DayPlan {
  const resolved = resolveMode(settings, date);
  const count = settings.experience === "new" ? 4 : settings.experience === "some" ? 5 : 6;
  const ids = FOCUS_IDS[focus][resolved.mode].slice(0, count);
  const recommended = ids.map((id, index) => prescribe(id, settings.goal, settings.experience, index === 0 ? "main" : "assist"));
  const exercises = withExercisePrefs(recommended, settings.exercisePrefs);
  return {
    date: formatLocalDate(date),
    weekday: weekdayMon1(date),
    mode: resolved.mode,
    modeSource: resolved.source,
    goal: settings.goal,
    experience: settings.experience,
    frequency: settings.frequency,
    kind: "train",
    dayType: "custom",
    lighter: false,
    title: `${FOCUS_LABEL[focus]} · ${MODE_LABEL[resolved.mode]}`,
    summary: `按当前${MODE_LABEL[resolved.mode]}，直接放上${FOCUS_LABEL[focus]}的经典动作。这是可调整的建议，不是只对这个部位的减脂承诺。`,
    notes: [
      resolved.mode === "travel"
        ? "出差版只用徒手。没有可靠固定点时，不要把家具或门框当成拉力器。"
        : "居家版优先使用哑铃。重量按单只填写，觉得不稳就减轻。",
      "可以拖拽调整顺序，或复制到自定义模板里增删动作。单练这一部位不会打乱本周推、拉、腿的日子。",
    ],
    exercises,
    estimatedMin: estimateMinutes(exercises),
  };
}
