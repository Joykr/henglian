import { getExercise } from "@/lib/exercises";
import type { BodyMetric, Category, CompletedSession, Equipment, Exercise, PlannedExercise } from "@/lib/types";

/** Compendium：一般力量训练约 3.5 MET，较激烈约 6.0；混合取中间并按动作微调。 */
const MET_RECOVERY = 2.3;
const MET_BODYWEIGHT = 3.5;
const MET_MIXED = 4.5;
const MET_WEIGHTED = 5.5;
/** 次数动作每下按约 3 秒计工作时间。 */
const SEC_PER_REP = 3;
/** 动作之间换项缓冲。 */
const TRANSITION_SEC = 25;
/** 尚未记体重时，用此默认值估算推荐消耗，避免标题旁空白。 */
export const DEFAULT_PLAN_WEIGHT_KG = 60;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function round0(value: number): number {
  return Math.round(value);
}

/** 取指定日期及以前最近一条体态记录（用于训练日体重 / 基础代谢）。 */
export function bodyMetricAsOf(metrics: readonly BodyMetric[], date: string): BodyMetric | null {
  const eligible = metrics.filter((item) => item.date <= date);
  if (eligible.length === 0) return null;
  return [...eligible].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0] ?? null;
}

/**
 * Katch–McArdle 基础代谢（kcal/天）。
 * 需要体重与体脂率；瘦体重 LBM = 体重 × (1 − 体脂%/100)，BMR = 370 + 21.6 × LBM。
 * 身高不进入该公式，但与体重一起用于 BMI。
 */
export function calcBmr(weightKg?: number, bodyFatPct?: number): number | null {
  if (!isFiniteNumber(weightKg) || weightKg <= 0) return null;
  if (!isFiniteNumber(bodyFatPct) || bodyFatPct < 3 || bodyFatPct > 60) return null;
  const lean = weightKg * (1 - bodyFatPct / 100);
  if (lean <= 0) return null;
  return round0(370 + 21.6 * lean);
}

export function formatKcal(value: number | null | undefined, empty = "—"): string {
  if (!isFiniteNumber(value)) return empty;
  return `${value}`;
}

export type SessionBurnInput = {
  elapsedMs: number;
  dayType?: string;
  exercises?: ReadonlyArray<{
    equipment: Equipment;
    category: Category;
    sets: ReadonlyArray<{ done: boolean; weightKg?: number }>;
  }>;
};

/** 根据完成组数与是否负重，估算力量训练 MET。 */
export function sessionMet(input: SessionBurnInput): number {
  if (input.dayType === "recovery") return MET_RECOVERY;
  const exercises = input.exercises ?? [];
  const doneSets = exercises.flatMap((exercise) => exercise.sets.filter((set) => set.done));
  const weighted = doneSets.some((set) => (set.weightKg ?? 0) > 0)
    || exercises.some((exercise) => exercise.equipment === "dumbbell" && exercise.sets.some((set) => set.done));
  if (weighted) return MET_WEIGHTED;
  if (doneSets.length >= 10) return MET_MIXED;
  return MET_BODYWEIGHT;
}

/**
 * 单次训练消耗（kcal）≈ MET × 体重(kg) × 小时。
 * 时长含组间休息，属于整场会话估算，不是器械功率计。
 */
export function estimateSessionKcal(input: SessionBurnInput, weightKg?: number): number | null {
  if (!isFiniteNumber(weightKg) || weightKg <= 0) return null;
  if (!isFiniteNumber(input.elapsedMs) || input.elapsedMs < 60_000) return null;
  const hours = input.elapsedMs / 3_600_000;
  const met = sessionMet(input);
  return Math.max(1, round0(met * weightKg * hours));
}

export function estimateCompletedSessionKcal(
  session: Pick<CompletedSession, "elapsedMs" | "dayType" | "exercises" | "date">,
  metrics: readonly BodyMetric[],
): number | null {
  if (session.dayType === "recovery" && session.elapsedMs < 60_000) return null;
  const weightKg = bodyMetricAsOf(metrics, session.date)?.weightKg;
  return estimateSessionKcal(session, weightKg);
}

export type PlannedBurnItem = Pick<PlannedExercise, "exerciseId" | "sets" | "reps" | "durationSec" | "restSec" | "weightKg">;

/** 按处方估算单个动作做完所需秒数（含组间休息）。 */
export function estimatePlannedExerciseSec(item: PlannedBurnItem, exercise: Pick<Exercise, "timed" | "perSide">): number {
  const sets = Math.max(1, item.sets || 1);
  const workPerSet = exercise.timed
    ? Math.max(5, item.durationSec ?? 30)
    : Math.max(5, (item.reps ?? 10) * SEC_PER_REP * (exercise.perSide ? 2 : 1));
  const rest = Math.max(0, (sets - 1) * (item.restSec || 0));
  return sets * workPerSet + rest;
}

/** 整组推荐动作做完的预估时长（毫秒）。 */
export function estimatePlanDurationMs(
  items: readonly PlannedBurnItem[],
  customExercises?: readonly Exercise[],
): number {
  if (items.length === 0) return 0;
  let totalSec = 0;
  for (const item of items) {
    const exercise = getExercise(item.exerciseId, customExercises);
    if (!exercise) continue;
    totalSec += estimatePlannedExerciseSec(item, exercise);
  }
  totalSec += Math.max(0, items.length - 1) * TRANSITION_SEC;
  return totalSec * 1000;
}

/**
 * 推荐动作全部做完的预估消耗（kcal）。
 * 用处方推算时长，再套用 MET × 体重 × 小时。
 */
export function estimatePlanKcal(
  items: readonly PlannedBurnItem[],
  weightKg: number | undefined,
  customExercises?: readonly Exercise[],
  dayType?: string,
): number | null {
  if (!isFiniteNumber(weightKg) || weightKg <= 0 || items.length === 0) return null;
  const exercises = items.flatMap((item) => {
    const exercise = getExercise(item.exerciseId, customExercises);
    if (!exercise) return [];
    return [{
      equipment: exercise.equipment,
      category: exercise.category,
      sets: Array.from({ length: Math.max(1, item.sets || 1) }, () => ({
        done: true,
        weightKg: item.weightKg,
      })),
    }];
  });
  if (exercises.length === 0) return null;
  const elapsedMs = estimatePlanDurationMs(items, customExercises);
  return estimateSessionKcal({ elapsedMs, dayType, exercises }, weightKg);
}

/** 单个推荐动作做完的预估消耗。 */
export function estimatePlannedExerciseKcal(
  item: PlannedBurnItem,
  weightKg: number | undefined,
  customExercises?: readonly Exercise[],
): number | null {
  return estimatePlanKcal([item], weightKg, customExercises);
}
