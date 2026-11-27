import { describe, expect, it } from "vitest";
import {
  bodyMetricAsOf,
  calcBmr,
  estimateCompletedSessionKcal,
  estimatePlanKcal,
  estimateSessionKcal,
  sessionMet,
} from "@/lib/calories";
import type { BodyMetric, CompletedSession } from "@/lib/types";

const metric = (partial: Partial<BodyMetric> & Pick<BodyMetric, "id" | "date">): BodyMetric => ({
  note: "",
  createdAt: "2026-11-27T00:00:00.000Z",
  ...partial,
});

describe("calories", () => {
  it("Katch–McArdle 基础代谢", () => {
    // 62.5kg · 22% → LBM 48.75 → 370 + 21.6*48.75 = 1423
    expect(calcBmr(62.5, 22)).toBe(1423);
    expect(calcBmr(62.5, undefined)).toBeNull();
    expect(calcBmr(undefined, 22)).toBeNull();
  });

  it("取训练日及以前最近体重", () => {
    const metrics = [
      metric({ id: "a", date: "2026-11-20", weightKg: 63 }),
      metric({ id: "b", date: "2026-11-25", weightKg: 62 }),
      metric({ id: "c", date: "2026-11-28", weightKg: 61 }),
    ];
    expect(bodyMetricAsOf(metrics, "2026-11-26")?.weightKg).toBe(62);
    expect(bodyMetricAsOf(metrics, "2026-11-19")).toBeNull();
  });

  it("按 MET × 体重 × 小时估算训练消耗", () => {
    const kcal = estimateSessionKcal(
      {
        elapsedMs: 60 * 60_000,
        dayType: "push",
        exercises: [
          {
            equipment: "dumbbell",
            category: "chest",
            sets: [{ done: true, weightKg: 8 }, { done: true, weightKg: 8 }],
          },
        ],
      },
      60,
    );
    // MET 5.5 × 60kg × 1h = 330
    expect(kcal).toBe(330);
    expect(sessionMet({ elapsedMs: 0, dayType: "recovery" })).toBe(2.3);
    expect(estimateSessionKcal({ elapsedMs: 30_000 }, 60)).toBeNull();
  });

  it("按推荐处方估算整组做完消耗", () => {
    const kcal = estimatePlanKcal(
      [
        { exerciseId: "bw-pushup", sets: 3, reps: 12, restSec: 60 },
        { exerciseId: "bw-plank", sets: 3, durationSec: 30, restSec: 45 },
      ],
      60,
    );
    expect(kcal).toBeGreaterThan(20);
    expect(kcal).toBeLessThan(200);
    expect(estimatePlanKcal([], 60)).toBeNull();
    expect(estimatePlanKcal([{ exerciseId: "bw-pushup", sets: 3, reps: 12, restSec: 60 }], undefined)).toBeNull();
  });

  it("完成记录用当日及以前体重", () => {
    const session = {
      date: "2026-11-27",
      dayType: "pull",
      elapsedMs: 45 * 60_000,
      exercises: [
        {
          equipment: "bodyweight",
          category: "back",
          sets: Array.from({ length: 12 }, (_, i) => ({ id: `s${i}`, done: true })),
        },
      ],
    } as Pick<CompletedSession, "date" | "dayType" | "elapsedMs" | "exercises">;
    const metrics = [metric({ id: "m", date: "2026-11-26", weightKg: 70 })];
    // MET_MIXED 4.5 × 70 × 0.75 = 236.25 → 236
    expect(estimateCompletedSessionKcal(session, metrics)).toBe(236);
    expect(estimateCompletedSessionKcal(session, [])).toBeNull();
  });
});
