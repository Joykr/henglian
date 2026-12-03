import { describe, expect, it } from "vitest";
import { buildTrainingContextPrompt, parseCozeSseChunk } from "@/lib/coze";
import { initialState } from "@/lib/reducer";
import { buildSampleSessions } from "@/lib/sample";
import type { CompletedSession } from "@/lib/types";

describe("parseCozeSseChunk", () => {
  it("parses split chunks and CRLF line endings across chat events", () => {
    const firstChunk =
      "event:conversation.chat.created\r\ndata:{\"conversation_id\":\"conv_123\"}\r\n\r\n" +
      "event: conversation.message.delta\r\ndata: {\"type\":\"answer\",\"content\":\"你好\"}\r\n\r\n" +
      "event: conversation.message.delta\r\ndata: {\"type\":\"answer\",\"conte";

    const first = parseCozeSseChunk(firstChunk);
    expect(first.events).toEqual([
      { type: "meta", conversationId: "conv_123" },
      { type: "delta", content: "你好" },
    ]);

    const secondChunk =
      first.rest +
      "nt\":\"，我是衡练助手\"}\r\n\r\n" +
      "event: conversation.message.completed\r\ndata: {\"type\":\"follow_up\",\"content\":\"今天练什么？\"}\r\n\r\n" +
      "event: conversation.chat.completed\r\ndata: {\"conversation_id\":\"conv_123\"}\r\n\r\n";

    const second = parseCozeSseChunk(secondChunk);
    expect(second.rest).toBe("");
    expect(second.events).toEqual([
      { type: "delta", content: "，我是衡练助手" },
      { type: "follow_up", content: "今天练什么？" },
      { type: "done", conversationId: "conv_123" },
    ]);
  });

  it("handles chat failure and error events", () => {
    const chunk =
      "event: conversation.chat.failed\ndata: {\"last_error\":{\"msg\":\"额度不足\"}}\n\n" +
      "event: error\ndata: {\"msg\":\"令牌无效\"}\n\n" +
      "event: done\ndata: [DONE]\n\n";

    const result = parseCozeSseChunk(chunk);
    expect(result.rest).toBe("");
    expect(result.events).toEqual([
      { type: "error", message: "额度不足" },
      { type: "error", message: "令牌无效" },
      { type: "done" },
    ]);
  });
});

describe("buildTrainingContextPrompt", () => {
  it("summarizes empty state concisely and ignores sample sessions", () => {
    const state = initialState("2026-12-02T00:00:00.000Z");
    state.sessions = buildSampleSessions("2026-12-02");

    const summary = buildTrainingContextPrompt(state, "2026-12-02");
    expect(summary).toContain("近7天已练0次");
    expect(summary).not.toContain("最近训练:");
    expect(summary.length).toBeLessThanOrEqual(180);
  });

  it("includes recent real workout and latest weight", () => {
    const state = initialState("2026-12-02T00:00:00.000Z");
    state.settings.mode = "home";
    state.settings.goal = "muscle";
    state.bodyMetrics = [
      {
        id: "bm_1",
        date: "2026-12-01",
        weightKg: 68.5,
        note: "",
        createdAt: "2026-12-01T08:00:00.000Z",
      },
    ];
    const realSession: CompletedSession = {
      id: "sess_1",
      startedAt: "2026-11-30T10:00:00.000Z",
      completedAt: "2026-11-30T10:40:00.000Z",
      elapsedMs: 40 * 60_000,
      date: "2026-11-30",
      mode: "home",
      goal: "muscle",
      dayType: "push",
      name: "胸肩推举",
      notes: "",
      exercises: [],
      isSample: false,
    };
    state.sessions = [realSession];

    const summary = buildTrainingContextPrompt(state, "2026-12-02");
    expect(summary).toContain("居家(哑铃)");
    expect(summary).toContain("增肌");
    expect(summary).toContain("近7天已练1次");
    expect(summary).toContain("最近训练:2026-11-30 胸肩推举");
    expect(summary).toContain("体重:68.5kg");
    expect(summary.length).toBeLessThanOrEqual(180);
  });
});
