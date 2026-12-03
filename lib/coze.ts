import { bodyMetricAsOf } from "@/lib/calories";
import { EXPERIENCE_LABEL, FREQUENCY_LABEL, GOAL_LABEL } from "@/lib/copy";
import { addDays, formatLocalDate, parseLocalDate } from "@/lib/dates";
import { resolveMode } from "@/lib/mode";
import type { AppState } from "@/lib/types";

export const DEFAULT_COZE_BOT_ID = "7712680631465427007";
export const COZE_STORE_AGENT_URL =
  "https://www.coze.cn/store/agent/7712680631465427007?bot_id=true";
export const COZE_API_BASE = "https://api.coze.cn";

export type AssistantRole = "user" | "assistant";

export interface AssistantMessage {
  id: string;
  role: AssistantRole;
  content: string;
  createdAt: string;
  error?: boolean;
}

export type CozeStreamEvent =
  | { type: "meta"; conversationId: string }
  | { type: "delta"; content: string }
  | { type: "answer_done"; content: string }
  | { type: "follow_up"; content: string }
  | { type: "done"; conversationId?: string }
  | { type: "error"; message: string };

interface CozeRawPayload {
  conversation_id?: string;
  type?: string;
  content?: unknown;
  msg?: string;
  message?: string;
  last_error?: { msg?: string };
}

function parseFrame(frame: string): CozeStreamEvent | null {
  let eventName = "";
  const dataLines: string[] = [];

  for (const rawLine of frame.split("\n")) {
    const line = rawLine.trimEnd();
    if (!line || line.startsWith(":")) continue;
    if (line.startsWith("event:")) {
      eventName = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart());
    }
  }

  const dataStr = dataLines.join("\n").trim();
  if (!eventName && !dataStr) return null;

  if (eventName === "done" || dataStr === "[DONE]") {
    return { type: "done" };
  }

  if (!dataStr) return null;

  let payload: CozeRawPayload;
  try {
    payload = JSON.parse(dataStr) as CozeRawPayload;
  } catch {
    return null;
  }

  switch (eventName) {
    case "conversation.chat.created":
      return payload.conversation_id
        ? { type: "meta", conversationId: payload.conversation_id }
        : null;

    case "conversation.message.delta":
      if (
        (payload.type === "answer" || !payload.type) &&
        typeof payload.content === "string" &&
        payload.content.length > 0
      ) {
        return { type: "delta", content: payload.content };
      }
      return null;

    case "conversation.message.completed":
      if (typeof payload.content !== "string" || !payload.content) return null;
      if (payload.type === "answer") {
        return { type: "answer_done", content: payload.content };
      }
      if (payload.type === "follow_up") {
        return { type: "follow_up", content: payload.content };
      }
      return null;

    case "conversation.chat.completed":
      return { type: "done", conversationId: payload.conversation_id };

    case "conversation.chat.failed":
      return {
        type: "error",
        message: payload.last_error?.msg || "智能体回复失败，请稍后重试",
      };

    case "error":
      return {
        type: "error",
        message: payload.msg || payload.message || "扣子接口返回错误",
      };

    default:
      return null;
  }
}

/** 解析扣子 v3/chat SSE 响应分片，返回已完整解析的事件与未完结缓冲。 */
export function parseCozeSseChunk(buffer: string): {
  events: CozeStreamEvent[];
  rest: string;
} {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const parts = normalized.split("\n\n");
  const rest = parts.pop() ?? "";
  const events: CozeStreamEvent[] = [];

  for (const part of parts) {
    const parsed = parseFrame(part);
    if (parsed) events.push(parsed);
  }

  return { events, rest };
}

/** 根据用户当前状态生成简明训练概况，供首轮对话附带给衡练助手。 */
export function buildTrainingContextPrompt(state: AppState, todayKey: string): string {
  const todayDate = parseLocalDate(todayKey);
  const { mode } = resolveMode(state.settings, todayDate);
  const modeShort = mode === "home" ? "居家(哑铃)" : "出差(徒手)";
  const weekStartKey = formatLocalDate(addDays(todayDate, -6));

  const realTrainingSessions = state.sessions
    .filter((session) => !session.isSample && session.dayType !== "recovery")
    .sort((a, b) => (a.date === b.date ? b.completedAt.localeCompare(a.completedAt) : b.date.localeCompare(a.date)));

  const weekCount = realTrainingSessions.filter(
    (session) => session.date >= weekStartKey && session.date <= todayKey,
  ).length;

  const latest = realTrainingSessions[0];
  const latestWeight = bodyMetricAsOf(state.bodyMetrics ?? [], todayKey)?.weightKg;

  const parts = [
    `场景:${modeShort}`,
    `目标:${GOAL_LABEL[state.settings.goal]}`,
    `经验:${EXPERIENCE_LABEL[state.settings.experience]}`,
    `频率:${FREQUENCY_LABEL[state.settings.frequency]}`,
    `近7天已练${weekCount}次`,
  ];

  if (latest) {
    parts.push(`最近训练:${latest.date} ${latest.name}`.slice(0, 28));
  }
  if (typeof latestWeight === "number") {
    parts.push(`体重:${latestWeight}kg`);
  }

  const summary = parts.join("，");
  return summary.length <= 180 ? summary : summary.slice(0, 179) + "…";
}
