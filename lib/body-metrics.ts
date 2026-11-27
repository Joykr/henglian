import { isValidDateString } from "@/lib/dates";
import type { BodyMetric } from "@/lib/types";

export const MAX_BODY_METRICS = 400;

export type BodyMetricKey = "weightKg" | "muscleKg" | "bodyFatPct" | "heightCm";

export const BODY_METRIC_LABEL: Record<BodyMetricKey, string> = {
  weightKg: "体重",
  muscleKg: "肌肉量",
  bodyFatPct: "体脂率",
  heightCm: "身高",
};

export const BODY_METRIC_UNIT: Record<BodyMetricKey, string> = {
  weightKg: "kg",
  muscleKg: "kg",
  bodyFatPct: "%",
  heightCm: "cm",
};

export interface BodyMetricInput {
  id?: string;
  date: string;
  heightCm?: number | "";
  weightKg?: number | "";
  muscleKg?: number | "";
  bodyFatPct?: number | "";
  note?: string;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function parseOptional(value: number | "" | undefined, min: number, max: number, label: string, errors: string[]): number | undefined {
  if (value === "" || value == null) return undefined;
  if (!isFiniteNumber(value)) {
    errors.push(`${label}无效。`);
    return undefined;
  }
  if (value < min || value > max) {
    errors.push(`${label}请填写 ${min}–${max}。`);
    return undefined;
  }
  return round1(value);
}

export function validateBodyMetricInput(input: BodyMetricInput, today: string): string[] {
  const errors: string[] = [];
  if (!isValidDateString(input.date)) errors.push("日期格式应为 YYYY-MM-DD。");
  else if (input.date > today) errors.push("不能给未来的日期记指标。");
  const heightCm = parseOptional(input.heightCm, 100, 250, "身高", errors);
  const weightKg = parseOptional(input.weightKg, 25, 300, "体重", errors);
  const muscleKg = parseOptional(input.muscleKg, 10, 120, "肌肉量", errors);
  const bodyFatPct = parseOptional(input.bodyFatPct, 3, 60, "体脂率", errors);
  if (heightCm == null && weightKg == null && muscleKg == null && bodyFatPct == null) {
    errors.push("请至少填写一项指标。");
  }
  if (typeof input.note === "string" && input.note.length > 80) errors.push("备注请少于 80 字。");
  return [...new Set(errors)];
}

export function buildBodyMetric(input: BodyMetricInput, nowIso: string, existingId?: string): BodyMetric | null {
  if (!isValidDateString(input.date)) return null;
  const heightCm = input.heightCm === "" || input.heightCm == null || !Number.isFinite(Number(input.heightCm))
    ? undefined
    : round1(Number(input.heightCm));
  const weightKg = input.weightKg === "" || input.weightKg == null || !Number.isFinite(Number(input.weightKg))
    ? undefined
    : round1(Number(input.weightKg));
  const muscleKg = input.muscleKg === "" || input.muscleKg == null || !Number.isFinite(Number(input.muscleKg))
    ? undefined
    : round1(Number(input.muscleKg));
  const bodyFatPct = input.bodyFatPct === "" || input.bodyFatPct == null || !Number.isFinite(Number(input.bodyFatPct))
    ? undefined
    : round1(Number(input.bodyFatPct));
  if (heightCm == null && weightKg == null && muscleKg == null && bodyFatPct == null) return null;
  return {
    id: existingId || input.id || `bm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    date: input.date,
    heightCm,
    weightKg,
    muscleKg,
    bodyFatPct,
    note: (input.note ?? "").trim().slice(0, 80),
    createdAt: nowIso,
  };
}

export function latestBodyMetric(metrics: readonly BodyMetric[]): BodyMetric | null {
  if (metrics.length === 0) return null;
  return [...metrics].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0] ?? null;
}

export function sortedBodyMetrics(metrics: readonly BodyMetric[]): BodyMetric[] {
  return [...metrics].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export function bodyMetricSeries(metrics: readonly BodyMetric[], key: BodyMetricKey): Array<{ date: string; value: number }> {
  return sortedBodyMetrics(metrics)
    .filter((item) => isFiniteNumber(item[key]))
    .map((item) => ({ date: item.date, value: item[key] as number }));
}

/** BMI：体重(kg) / 身高(m)^2 */
export function calcBmi(weightKg?: number, heightCm?: number): number | null {
  if (!isFiniteNumber(weightKg) || !isFiniteNumber(heightCm) || heightCm <= 0) return null;
  const meters = heightCm / 100;
  return round1(weightKg / (meters * meters));
}

export function formatMetric(value: number | undefined, unit: string): string {
  if (!isFiniteNumber(value)) return "—";
  return `${value}${unit}`;
}

export function isValidHeightCm(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 100 && value <= 250 && round1(value) === value;
}
