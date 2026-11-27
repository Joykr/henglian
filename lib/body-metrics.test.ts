import { describe, expect, it } from "vitest";
import { buildBodyMetric, calcBmi, validateBodyMetricInput } from "@/lib/body-metrics";
import { initialState, reduce } from "@/lib/reducer";
import { parseBackup, stateToBackup } from "@/lib/transfer";

describe("体态指标", () => {
  it("保存后可按日期覆盖，并随备份往返", () => {
    let state = reduce(
      initialState(),
      {
        type: "save-body-metric",
        today: "2026-11-27",
        input: { date: "2026-11-27", weightKg: 62.5, bodyFatPct: 22, heightCm: 170 },
      },
      "2026-11-27T00:00:00.000Z",
    );
    expect(state.bodyMetrics).toHaveLength(1);
    expect(state.settings.heightCm).toBe(170);

    state = reduce(
      state,
      {
        type: "save-body-metric",
        today: "2026-11-27",
        input: { date: "2026-11-27", weightKg: 62.1, muscleKg: 28.5 },
      },
      "2026-11-27T00:00:01.000Z",
    );
    expect(state.bodyMetrics).toHaveLength(1);
    expect(state.bodyMetrics[0].weightKg).toBe(62.1);
    expect(state.bodyMetrics[0].muscleKg).toBe(28.5);

    const parsed = parseBackup(JSON.stringify(stateToBackup(state, "2026-11-27T00:00:02.000Z")));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.bodyMetrics).toHaveLength(1);
    expect(parsed.backup.settings.heightCm).toBe(170);
  });

  it("拒绝空记录和未来日期", () => {
    expect(validateBodyMetricInput({ date: "2026-11-27" }, "2026-11-27")).toContain("请至少填写一项指标。");
    expect(validateBodyMetricInput({ date: "2026-11-28", weightKg: 60 }, "2026-11-27")).toContain("不能给未来的日期记指标。");
    expect(buildBodyMetric({ date: "2026-11-27", weightKg: 60 }, "2026-11-27T00:00:00.000Z")?.weightKg).toBe(60);
  });

  it("计算 BMI", () => {
    expect(calcBmi(68, 175)).toBe(22.2);
    expect(calcBmi(undefined, 175)).toBeNull();
  });

  it("旧备份没有 bodyMetrics 仍可导入", () => {
    const backup = stateToBackup(initialState("2026-11-27T00:00:00.000Z"), "2026-11-27T00:00:01.000Z");
    const legacy = { ...backup } as unknown as Record<string, unknown>;
    delete legacy.bodyMetrics;
    const settings = { ...(legacy.settings as object) } as Record<string, unknown>;
    delete settings.heightCm;
    legacy.settings = settings;
    const parsed = parseBackup(JSON.stringify(legacy));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.bodyMetrics).toEqual([]);
    expect(parsed.backup.settings.heightCm).toBe(0);
  });
});
