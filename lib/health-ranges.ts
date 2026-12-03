import { addDays, formatLocalDate, isValidDateString, parseLocalDate } from "@/lib/dates";
import { createId } from "@/lib/format";
import type { CompletedSession, HealthRange, HealthRangeKind } from "@/lib/types";

export type { HealthRange, HealthRangeKind } from "@/lib/types";

/** 身体状态区间：姨妈期与长痘修养。date 是闭区间，包含起止两天。 */
export type HealthRangeEdge = "single" | "start" | "mid" | "end";

export interface HealthRangeOnDate {
  range: HealthRange;
  dayIndex: number;
  dayCount: number;
  edge: HealthRangeEdge;
}

export const HEALTH_RANGE_KINDS: HealthRangeKind[] = ["period", "acne"];
export const HEALTH_RANGE_LABEL: Record<HealthRangeKind, string> = {
  period: "姨妈期",
  acne: "长痘修养",
};
export const MAX_HEALTH_RANGE_DAYS = 60;
export const MAX_HEALTH_RANGES = 120;
export const MIN_CYCLE_DAYS = 14;
export const MAX_CYCLE_DAYS = 90;
export const MAX_CYCLE_COUNT = 24;

/** 按固定间隔批量生成周期段；生成后每段都是可单独编辑的普通区间。 */
export interface HealthCycleBatch {
  kind: HealthRangeKind;
  anchor: string;
  cycleDays: number;
  durationDays: number;
  count: number;
  note: string;
}

export interface HealthCycleBatchResult {
  ranges: HealthRange[];
  skipped: number;
}

const MS_PER_DAY = 86_400_000;

export function healthRangeDayCount(range: HealthRange): number {
  if (!isValidDateString(range.start) || !isValidDateString(range.end)) return 0;
  const diff = parseLocalDate(range.end).getTime() - parseLocalDate(range.start).getTime();
  return Math.round(diff / MS_PER_DAY) + 1;
}

export function formatHealthRange(range: HealthRange): string {
  return `${range.start} — ${range.end}`;
}

/** 恢复日与长痘修养互斥，取已有恢复日日期用于校验和批量生成。 */
export function recoveryDatesOf(sessions: readonly CompletedSession[]): string[] {
  return sessions.filter((session) => session.dayType === "recovery").map((session) => session.date);
}

export function validateHealthCycleBatch(input: HealthCycleBatch): string[] {
  const errors: string[] = [];
  if (!HEALTH_RANGE_KINDS.includes(input.kind)) errors.push("区间类型无效。");
  if (!isValidDateString(input.anchor)) errors.push("起始日期无效。");
  if (!Number.isInteger(input.cycleDays) || input.cycleDays < MIN_CYCLE_DAYS || input.cycleDays > MAX_CYCLE_DAYS) {
    errors.push(`周期天数需在 ${MIN_CYCLE_DAYS}–${MAX_CYCLE_DAYS} 之间。`);
  }
  if (!Number.isInteger(input.durationDays) || input.durationDays < 1 || input.durationDays > MAX_HEALTH_RANGE_DAYS) {
    errors.push(`持续天数需在 1–${MAX_HEALTH_RANGE_DAYS} 之间。`);
  }
  if (!Number.isInteger(input.count) || input.count < 1 || input.count > MAX_CYCLE_COUNT) {
    errors.push(`一次最多生成 ${MAX_CYCLE_COUNT} 段。`);
  }
  if (typeof input.note !== "string" || input.note.length > 80) errors.push("备注最多 80 字。");
  if (Number.isInteger(input.durationDays) && Number.isInteger(input.cycleDays) && input.durationDays > input.cycleDays) {
    errors.push("持续天数不能大于周期天数，否则相邻两段会重叠。");
  }
  return errors;
}

/** 与已有同类区间重叠的段落直接跳过；长痘修养还会跳过已有恢复日的段落。 */
export function generateHealthCycles(input: HealthCycleBatch, existing: readonly HealthRange[], recoveryDates: readonly string[] = []): HealthCycleBatchResult {
  if (validateHealthCycleBatch(input).length > 0) return { ranges: [], skipped: 0 };
  const anchor = parseLocalDate(input.anchor);
  const createdAt = new Date().toISOString();
  const taken = existing.filter((range) => range.kind === input.kind);
  const blocked = input.kind === "acne" ? recoveryDates : [];
  const ranges: HealthRange[] = [];
  let skipped = 0;
  for (let index = 0; index < input.count; index += 1) {
    const start = formatLocalDate(addDays(anchor, index * input.cycleDays));
    const end = formatLocalDate(addDays(parseLocalDate(start), input.durationDays - 1));
    const overlaps = [...taken, ...ranges].some((range) => start <= range.end && range.start <= end)
      || blocked.some((date) => date >= start && date <= end);
    if (overlaps) {
      skipped += 1;
      continue;
    }
    ranges.push({
      id: createId("hr"),
      kind: input.kind,
      start,
      end,
      note: input.note.trim(),
      createdAt,
    });
  }
  return { ranges, skipped };
}

/** 同类区间不允许重叠，跨类可重叠；长痘修养与恢复日互斥。 */
export function validateHealthRange(range: HealthRange, others: readonly HealthRange[] = [], recoveryDates: readonly string[] = []): string[] {
  const errors: string[] = [];
  if (typeof range.id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(range.id)) errors.push("区间编号无效。");
  if (!HEALTH_RANGE_KINDS.includes(range.kind)) errors.push("区间类型无效。");
  if (typeof range.note !== "string" || range.note.length > 80) errors.push("备注最多 80 字。");
  if (typeof range.createdAt !== "string" || !Number.isFinite(Date.parse(range.createdAt))) errors.push("创建时间无效。");
  if (!isValidDateString(range.start) || !isValidDateString(range.end)) {
    errors.push("起止日期无效。");
    return errors;
  }
  if (range.end < range.start) {
    errors.push("结束日期不能早于开始日期。");
    return errors;
  }
  const days = healthRangeDayCount(range);
  if (days > MAX_HEALTH_RANGE_DAYS) errors.push(`一次最多记录 ${MAX_HEALTH_RANGE_DAYS} 天。`);
  if (HEALTH_RANGE_KINDS.includes(range.kind)) {
    const overlap = others.some((other) => other.kind === range.kind && other.id !== range.id
      && isValidDateString(other.start) && isValidDateString(other.end)
      && range.start <= other.end && other.start <= range.end);
    if (overlap) errors.push(`${HEALTH_RANGE_LABEL[range.kind]}日期与已有区间重叠，请修改起止日期。`);
  }
  if (range.kind === "acne" && recoveryDates.some((date) => date >= range.start && date <= range.end)) {
    errors.push("这段日期里已有恢复日记录，长痘修养与恢复日不能同天，请先改掉恢复日。");
  }
  return errors;
}

function markForDate(date: string, range: HealthRange): HealthRangeOnDate | null {
  if (!isValidDateString(date) || date < range.start || date > range.end) return null;
  const dayIndex = Math.round((parseLocalDate(date).getTime() - parseLocalDate(range.start).getTime()) / MS_PER_DAY) + 1;
  const dayCount = healthRangeDayCount(range);
  const edge: HealthRangeEdge = dayCount <= 1 ? "single"
    : date === range.start ? "start"
      : date === range.end ? "end"
        : "mid";
  return { range, dayIndex, dayCount, edge };
}

/** 同一天可能同时处于姨妈期和长痘修养，返回两类标记（按固定顺序）。 */
export function healthRangesOnDate(date: string, ranges: readonly HealthRange[]): HealthRangeOnDate[] {
  return ranges
    .map((range) => markForDate(date, range))
    .filter((mark): mark is HealthRangeOnDate => mark !== null)
    .sort((a, b) => HEALTH_RANGE_KINDS.indexOf(a.range.kind) - HEALTH_RANGE_KINDS.indexOf(b.range.kind));
}

export function healthRangeOnDate(date: string, ranges: readonly HealthRange[], kind?: HealthRangeKind): HealthRangeOnDate | null {
  const marks = healthRangesOnDate(date, ranges);
  return (kind ? marks.find((mark) => mark.range.kind === kind) : marks[0]) ?? null;
}
