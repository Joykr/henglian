import { describe, expect, it } from "vitest";
import { canShowTip, pickTip, timeTip, TIP_INTERVAL_MS } from "@/lib/assistant-tips";

function at(hour: number, minute = 0): Date {
  return new Date(2026, 0, 1, hour, minute, 0, 0);
}

describe("timeTip 时间段问候", () => {
  it("覆盖四个时段", () => {
    expect(timeTip(at(6))?.id).toBe("morning");
    expect(timeTip(at(9, 59))?.id).toBe("morning");
    expect(timeTip(at(12))?.id).toBe("noon");
    expect(timeTip(at(13, 59))?.id).toBe("noon");
    expect(timeTip(at(18))?.id).toBe("evening");
    expect(timeTip(at(21, 29))?.id).toBe("evening");
    expect(timeTip(at(22, 30))?.id).toBe("night");
    expect(timeTip(at(23, 59))?.id).toBe("night");
    expect(timeTip(at(0))?.id).toBe("night");
    expect(timeTip(at(5, 59))?.id).toBe("night");
  });

  it("空档时段返回 null", () => {
    expect(timeTip(at(10))).toBeNull();
    expect(timeTip(at(11))).toBeNull();
    expect(timeTip(at(14))).toBeNull();
    expect(timeTip(at(17))).toBeNull();
    expect(timeTip(at(21, 30))).toBeNull();
  });
});

describe("pickTip 场景匹配", () => {
  it("今日页有选中部位时优先用部位 Tips", () => {
    expect(pickTip("/", "chest", at(18))?.id).toBe("focus-upper");
    expect(pickTip("/", "glutes", at(18))?.id).toBe("focus-lower");
    expect(pickTip("/", "core", at(18))?.id).toBe("focus-core");
  });

  it("今日页无部位时按时间段问候，空档回退到页面提示", () => {
    expect(pickTip("/", null, at(12)).id).toBe("noon");
    expect(pickTip("/", null, at(10)).id).toBe("page-today");
  });

  it("非今日页不使用部位 Tips，按时间段或页面提示", () => {
    expect(pickTip("/calendar", "glutes", at(23)).id).toBe("night");
    expect(pickTip("/data", "core", at(10)).id).toBe("page-data");
    expect(pickTip("/library", null, at(15)).id).toBe("page-library");
    expect(pickTip("/train", null, at(16)).id).toBe("page-default");
  });

  it("每条提示语重点词是正文子串，且提示语单行短文本", () => {
    const tips = [
      pickTip("/", "chest", at(10)),
      pickTip("/", "glutes", at(10)),
      pickTip("/", "core", at(10)),
      ...[at(7), at(13), at(19), at(23)].map((date) => pickTip("/", null, date)),
    ];
    for (const tip of tips) {
      expect(tip.text.length).toBeLessThanOrEqual(20);
      expect(tip.text).not.toContain("\n");
      if (tip.highlight) expect(tip.text).toContain(tip.highlight);
      expect(tip.prompt.length).toBeGreaterThan(0);
    }
  });
});

describe("canShowTip 打扰频率", () => {
  const now = new Date(2026, 0, 1, 10, 0, 0, 0).getTime();

  it("首次或未记录时允许弹出", () => {
    expect(canShowTip(null, now)).toBe(true);
    expect(canShowTip(undefined, now)).toBe(true);
  });

  it("30 分钟内不重复弹出", () => {
    expect(canShowTip(now - (TIP_INTERVAL_MS - 1000), now)).toBe(false);
    expect(canShowTip(now - 1000, now)).toBe(false);
  });

  it("满 30 分钟后允许再次弹出", () => {
    expect(canShowTip(now - TIP_INTERVAL_MS, now)).toBe(true);
    expect(canShowTip(now - TIP_INTERVAL_MS - 1, now)).toBe(true);
  });

  it("异常时间戳不弹出", () => {
    expect(canShowTip(Number.NaN, now)).toBe(false);
    expect(canShowTip(now + 1000, now)).toBe(false);
  });
});
