export const APP_KIND = "henglian-backup" as const;
export const APP_VERSION = 1 as const;
/** 单只哑铃的默认重量（公斤），没有个人设置和历史记录时使用。 */
export const DEFAULT_DUMBBELL_KG = 3 as const;

export type Mode = "travel" | "home";
export type Goal = "muscle" | "shape" | "cut";
export type Experience = "new" | "some" | "regular";
export type Frequency = 3 | 4 | 5;
export type Theme = "light" | "dark";
/** 外观主题：绿豆芽（深墨绿 + 鼠尾草绿）/ 粉小猪（可可棕 + 豆沙粉）/ 曜石黑（黑金 + 钛金灰）。 */
export type Skin = "sprout" | "piggy" | "obsidian";
export type Category = "chest" | "back" | "shoulders" | "arms" | "legs" | "core";
export type Equipment = "bodyweight" | "dumbbell";
export type DayType = "push" | "pull" | "legs" | "core" | "recovery" | "custom";
export type ModeSource = "day" | "week" | "default";
/** 动作部位标签；臀归入腿类目，但筛选时单独出现。 */
export type MusclePart = "chest" | "back" | "shoulders" | "glutes" | "legs" | "arms" | "core";

/** 单周自定义：按 ISO 周保存，每天可选具体部位、恢复，或留空用默认推荐。 */
export type WeekFocusChoice = "chest" | "back" | "shoulders" | "glutes" | "legs" | "arms" | "core" | "conditioning" | "rest";
export type WeekFocusMap = Record<string, Record<string, WeekFocusChoice>>;

/** 每个动作的个人处方覆盖。weightKg 是单只哑铃重量，不是两只合计；留空的字段沿用推荐值。 */
export interface ExercisePreference {
  sets?: number;
  weightKg?: number;
}
export type ExercisePreferenceMap = Record<string, ExercisePreference>;

export interface Settings {
  mode: Mode;
  goal: Goal;
  experience: Experience;
  frequency: Frequency;
  theme: Theme;
  /** 外观主题；旧备份缺少时按绿豆芽处理。 */
  skin: Skin;
  dayOverrides: Record<string, Mode>;
  weekOverrides: Record<string, Mode>;
  weekFocus: WeekFocusMap;
  exercisePrefs: ExercisePreferenceMap;
  setupDismissed: boolean;
  sleepTarget: string;
  /** 训练起点 YYYY-MM-DD；空字符串表示未设置。用于表达「从哪天开始练」，不虚构明细。 */
  trainingStartedOn: string;
  /** 身高（厘米）。0 或未设表示未填写；记录体态时可作默认身高。 */
  heightCm: number;
}

/** 体态指标打卡：同一天只保留一条，后写覆盖。 */
export interface BodyMetric {
  id: string;
  date: string;
  heightCm?: number;
  weightKg?: number;
  /** 骨骼肌 / 肌肉量（公斤）。 */
  muscleKg?: number;
  /** 体脂率（%）。 */
  bodyFatPct?: number;
  note: string;
  createdAt: string;
}

/** 早睡打卡。date 是入睡那天，target 是当次目标时间的快照，改目标不影响历史判定。 */
export interface SleepCheckIn {
  id: string;
  date: string;
  bedtime: string;
  target: string;
  note: string;
  createdAt: string;
}

/** 身体状态区间：姨妈期 / 长痘修养。闭区间，起止日都算在内。 */
export type HealthRangeKind = "period" | "acne";
export interface HealthRange {
  id: string;
  kind: HealthRangeKind;
  start: string;
  end: string;
  note: string;
  createdAt: string;
}

export interface Exercise {
  id: string;
  name: string;
  category: Category;
  equipment: Equipment;
  howTo: string;
  cues: string[];
  mistakes: string[];
  timed: boolean;
  perSide: boolean;
  reps: Record<Goal, number>;
  durationSec: Record<Goal, number>;
  caution?: string;
  level: Experience;
  /** 自定义动作的部位；内置动作不设，筛选走内置映射。 */
  parts?: MusclePart[];
}

export interface PlannedExercise {
  exerciseId: string;
  sets: number;
  reps?: number;
  durationSec?: number;
  restSec: number;
  /** 单只哑铃重量（公斤）。徒手动作留空。 */
  weightKg?: number;
  role: "main" | "assist";
}

export interface SetRecord {
  id: string;
  targetReps?: number;
  targetSec?: number;
  actualReps?: number;
  actualSec?: number;
  weightKg?: number;
  done: boolean;
}

export interface ExerciseRecord {
  instanceId: string;
  exerciseId: string;
  name: string;
  category: Category;
  equipment: Equipment;
  howTo: string;
  cues: string[];
  mistakes: string[];
  caution?: string;
  timed: boolean;
  perSide: boolean;
  restSec: number;
  sets: SetRecord[];
}

export interface TimeSegment {
  start: string;
  end?: string;
}

export interface ActiveSession {
  id: string;
  status: "running" | "paused";
  segments: TimeSegment[];
  startedAt: string;
  date: string;
  mode: Mode;
  goal: Goal;
  dayType: DayType;
  name: string;
  templateId?: string;
  notes: string;
  exercises: ExerciseRecord[];
}

/** 训练记录附图：文件在 Supabase Storage，这里只存路径。 */
export interface SessionPhoto {
  id: string;
  path: string;
  createdAt: string;
}

export interface CompletedSession {
  id: string;
  startedAt: string;
  completedAt: string;
  elapsedMs: number;
  date: string;
  mode: Mode;
  goal: Goal;
  dayType: DayType;
  name: string;
  templateId?: string;
  notes: string;
  exercises: ExerciseRecord[];
  photos?: SessionPhoto[];
  isSample: boolean;
}

export interface TemplateExercise {
  instanceId: string;
  exerciseId: string;
  sets: number;
  reps?: number;
  durationSec?: number;
  restSec: number;
  weightKg?: number;
}

export interface Template {
  id: string;
  name: string;
  mode: Mode | "any";
  dayType: DayType;
  exercises: TemplateExercise[];
  createdAt: string;
  updatedAt: string;
}

export interface AppState {
  version: typeof APP_VERSION;
  updatedAt: string;
  settings: Settings;
  templates: Template[];
  sessions: CompletedSession[];
  checkins: SleepCheckIn[];
  healthRanges: HealthRange[];
  customExercises: Exercise[];
  bodyMetrics: BodyMetric[];
  active: ActiveSession | null;
}

export interface BackupFile {
  kind: typeof APP_KIND;
  version: typeof APP_VERSION;
  exportedAt: string;
  updatedAt: string;
  settings: Settings;
  templates: Template[];
  sessions: CompletedSession[];
  checkins: SleepCheckIn[];
  healthRanges?: HealthRange[];
  customExercises: Exercise[];
  bodyMetrics: BodyMetric[];
  active: ActiveSession | null;
}
