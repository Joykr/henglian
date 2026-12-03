import { describe, expect, it } from "vitest";
import {
  generateHealthCycles,
  healthRangeDayCount,
  healthRangeOnDate,
  healthRangesOnDate,
  recoveryDatesOf,
  validateHealthCycleBatch,
  validateHealthRange,
  type HealthRange,
} from "@/lib/health-ranges";
import { initialState, reduce } from "@/lib/reducer";
import { validateCompletedEdit } from "@/lib/session";
import { parseBackup, stateToBackup } from "@/lib/transfer";
import type { CompletedSession } from "@/lib/types";

const NOW = "2026-12-02T00:00:00.000Z";

function range(patch: Partial<HealthRange> = {}): HealthRange {
  return {
    id: "hr_1",
    kind: "period",
    start: "2026-12-30",
    end: "2027-01-02",
    note: "",
    createdAt: NOW,
    ...patch,
  };
}

function recoverySession(date: string): CompletedSession {
  return {
    id: "sess_recovery",
    startedAt: `${date}T08:00:00.000Z`,
    completedAt: `${date}T08:10:00.000Z`,
    elapsedMs: 0,
    date,
    mode: "home",
    goal: "muscle",
    dayType: "recovery",
    name: "恢复活动",
    notes: "",
    exercises: [],
    isSample: false,
  };
}

describe("身体状态区间", () => {
  it("跨月区间按自然日计算天数，并给出起止和中段标记", () => {
    const item = range();
    expect(healthRangeDayCount(item)).toBe(4);
    expect(healthRangeOnDate("2026-12-29", [item])).toBeNull();
    expect(healthRangeOnDate("2026-12-30", [item])).toEqual({ range: item, dayIndex: 1, dayCount: 4, edge: "start" });
    expect(healthRangeOnDate("2026-12-31", [item])?.edge).toBe("mid");
    expect(healthRangeOnDate("2027-01-01", [item])?.dayIndex).toBe(3);
    expect(healthRangeOnDate("2027-01-02", [item])?.edge).toBe("end");
    expect(healthRangeOnDate("2027-01-03", [item])).toBeNull();
    expect(healthRangeOnDate("2026-12-30", [range({ end: "2026-12-30" })])?.edge).toBe("single");
  });

  it("同一天可以同时落在两类区间，顺序固定为姨妈期在前", () => {
    const marks = healthRangesOnDate("2026-12-31", [
      range({ id: "hr_acne", kind: "acne", start: "2026-12-31", end: "2027-01-03" }),
      range(),
    ]);
    expect(marks.map((mark) => mark.range.kind)).toEqual(["period", "acne"]);
    expect(marks[1].dayIndex).toBe(1);
  });

  it("拒绝倒序、超长和同类重叠，但允许跨类重叠", () => {
    const base = range();
    expect(validateHealthRange(range({ end: "2026-12-29" }))).toContain("结束日期不能早于开始日期。");
    expect(validateHealthRange(range({ end: "2027-03-01" })).length).toBeGreaterThan(0);
    expect(validateHealthRange(range({ id: "hr_2", start: "2027-01-02" }), [base]).length).toBeGreaterThan(0);
    expect(validateHealthRange(range({ id: "hr_3", kind: "acne", start: "2027-01-02" }), [base])).toEqual([]);
  });

  it("旧备份缺少字段时按空数组处理，新备份保留区间", () => {
    const state = { ...initialState(NOW), healthRanges: [range()] };
    const backup = stateToBackup(state, NOW);
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.healthRanges).toHaveLength(1);

    const legacy = { ...backup };
    delete legacy.healthRanges;
    const parsedLegacy = parseBackup(JSON.stringify(legacy));
    expect(parsedLegacy.ok).toBe(true);
    if (!parsedLegacy.ok) return;
    expect(parsedLegacy.backup.healthRanges).toEqual([]);
  });

  it("按周期一次生成多段，并跳过与已有周期重叠的段", () => {
    const batch = {
      kind: "period" as const,
      anchor: "2026-12-20",
      cycleDays: 28,
      durationDays: 5,
      count: 4,
      note: "规律周期",
    };
    expect(validateHealthCycleBatch(batch)).toEqual([]);
    const first = generateHealthCycles(batch, []);
    expect(first.ranges.map((item) => item.start)).toEqual([
      "2026-12-20",
      "2027-01-17",
      "2027-02-14",
      "2027-03-14",
    ]);
    expect(first.ranges[0].end).toBe("2026-12-24");
    expect(first.ranges.every((item) => item.note === "规律周期")).toBe(true);

    const again = generateHealthCycles(batch, first.ranges);
    expect(again.ranges).toHaveLength(0);
    expect(again.skipped).toBe(4);
    expect(validateHealthCycleBatch({ ...batch, durationDays: 30 })).toContain("持续天数不能大于周期天数，否则相邻两段会重叠。");
  });

  it("reducer 批量新增会过滤重叠段落", () => {
    let state = initialState(NOW);
    state = reduce(state, {
      type: "add-health-ranges",
      ranges: [range(), range({ id: "hr_2", start: "2026-12-31", end: "2027-01-03" })],
    }, NOW);
    expect(state.healthRanges).toHaveLength(1);
    expect(state.healthRanges[0].id).toBe("hr_1");
  });

  it("reducer 保存、拒绝重叠并删除区间", () => {
    let state = initialState(NOW);
    state = reduce(state, { type: "save-health-range", range: range() }, NOW);
    expect(state.healthRanges).toHaveLength(1);
    state = reduce(state, { type: "save-health-range", range: range({ id: "hr_2", start: "2027-01-02", end: "2027-01-04" }) }, NOW);
    expect(state.healthRanges).toHaveLength(1);
    state = reduce(state, { type: "delete-health-range", id: "hr_1" }, NOW);
    expect(state.healthRanges).toHaveLength(0);
  });

  it("长痘修养与恢复日互斥：区间覆盖恢复日时拒绝保存，姨妈期不受影响", () => {
    const dates = recoveryDatesOf([recoverySession("2027-01-01")]);
    expect(dates).toEqual(["2027-01-01"]);
    expect(validateHealthRange(range({ kind: "acne" }), [], dates).join("")).toContain("长痘修养与恢复日不能同天");
    expect(validateHealthRange(range(), [], dates)).toEqual([]);
  });

  it("恢复日落在长痘修养内时拒绝记录，改到区间外可保存", () => {
    const acne = range({ id: "hr_acne", kind: "acne" });
    expect(validateCompletedEdit(recoverySession("2027-01-01"), "2027-01-02", [acne]).join("")).toContain("长痘修养期间不记恢复日");
    expect(validateCompletedEdit(recoverySession("2027-01-04"), "2027-01-04", [acne])).toEqual([]);
  });

  it("批量生成长痘周期会跳过已有恢复日的段落，姨妈期不受影响", () => {
    const batch = {
      kind: "acne" as const,
      anchor: "2026-12-20",
      cycleDays: 14,
      durationDays: 5,
      count: 3,
      note: "",
    };
    const result = generateHealthCycles(batch, [], ["2027-01-03"]);
    expect(result.ranges.map((item) => item.start)).toEqual(["2026-12-20", "2027-01-17"]);
    expect(result.skipped).toBe(1);
    expect(generateHealthCycles({ ...batch, kind: "period" }, [], ["2027-01-03"]).ranges).toHaveLength(3);
  });

  it("reducer 双向拦截冲突，已有冲突数据不会因读取而被清空", () => {
    let state = initialState(NOW);
    state = reduce(state, { type: "save-health-range", range: range({ kind: "acne" }) }, NOW);
    state = reduce(state, { type: "add-completed", session: recoverySession("2027-01-01"), today: "2027-01-02" }, NOW);
    expect(state.sessions).toHaveLength(0);

    let other = initialState(NOW);
    other = reduce(other, { type: "add-completed", session: recoverySession("2027-01-01"), today: "2027-01-02" }, NOW);
    other = reduce(other, { type: "save-health-range", range: range({ kind: "acne" }) }, NOW);
    expect(other.healthRanges).toHaveLength(0);
    other = reduce(other, { type: "save-health-range", range: range() }, NOW);
    expect(other.healthRanges).toHaveLength(1);
  });
});
