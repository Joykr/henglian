import { type NextRequest, NextResponse } from "next/server";
import { COZE_API_BASE, DEFAULT_COZE_BOT_ID, parseCozeSseChunk } from "@/lib/coze";

export const dynamic = "force-dynamic";

interface ChatRequestBody {
  message?: unknown;
  conversationId?: unknown;
  context?: unknown;
  userId?: unknown;
}

const AUTH_ERROR_CODES = new Set([4100, 4101, 700012006]);

function mapUpstreamError(code: number | undefined, msg: string | undefined): { status: number; error: string } {
  const isAuth = typeof code === "number" && AUTH_ERROR_CODES.has(code);
  if (isAuth) {
    return { status: 401, error: msg || "扣子访问令牌无效或已过期，请检查配置" };
  }
  if (code === 4000 || code === 4200) {
    return { status: 400, error: msg || "智能体尚未发布 API 渠道或参数有误" };
  }
  return { status: 502, error: msg || "扣子智能体暂时无法响应，请稍后重试" };
}

export async function POST(request: NextRequest) {
  let body: ChatRequestBody;
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
  }

  const rawMessage = typeof body.message === "string" ? body.message.trim() : "";
  if (!rawMessage) {
    return NextResponse.json({ error: "请输入问题内容" }, { status: 400 });
  }
  if (rawMessage.length > 4000) {
    return NextResponse.json({ error: "问题内容请控制在 4000 字以内" }, { status: 400 });
  }

  const token =
    process.env.COZE_API_TOKEN?.trim() ||
    request.headers.get("x-coze-token")?.trim() ||
    "";
  if (!token) {
    return NextResponse.json(
      { error: "尚未配置扣子访问令牌（COZE_API_TOKEN）", code: "MISSING_TOKEN" },
      { status: 401 },
    );
  }

  const botId = process.env.COZE_BOT_ID?.trim() || DEFAULT_COZE_BOT_ID;
  const conversationId = typeof body.conversationId === "string" ? body.conversationId.trim() : "";
  const context = typeof body.context === "string" ? body.context.trim() : "";
  const userId = typeof body.userId === "string" && body.userId.trim() ? body.userId.trim() : "henglian_user";

  const finalContent =
    !conversationId && context
      ? `[用户当前训练概况：${context}]\n\n${rawMessage}`
      : rawMessage;

  const upstreamUrl = conversationId
    ? `${COZE_API_BASE}/v3/chat?conversation_id=${encodeURIComponent(conversationId)}`
    : `${COZE_API_BASE}/v3/chat`;

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({
        bot_id: botId,
        user_id: userId,
        stream: true,
        auto_save_history: true,
        additional_messages: [
          {
            role: "user",
            content: finalContent,
            content_type: "text",
          },
        ],
      }),
      signal: request.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return new NextResponse(null, { status: 499 });
    }
    return NextResponse.json({ error: "连接扣子接口失败，请检查网络" }, { status: 502 });
  }

  const contentType = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || contentType.includes("application/json")) {
    let parsed: { code?: number; msg?: string; message?: string } | null = null;
    try {
      parsed = (await upstream.json()) as { code?: number; msg?: string; message?: string };
    } catch {
      parsed = null;
    }
    if (!upstream.ok && (upstream.status === 401 || upstream.status === 403)) {
      return NextResponse.json(
        { error: parsed?.msg || parsed?.message || "扣子访问令牌鉴权失败，请检查令牌权限" },
        { status: 401 },
      );
    }
    const mapped = mapUpstreamError(parsed?.code, parsed?.msg || parsed?.message);
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }

  const upstreamBody = upstream.body;
  if (!upstreamBody) {
    return NextResponse.json({ error: "扣子接口未返回响应流" }, { status: 502 });
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = upstreamBody.getReader();
      let buffer = "";
      let emittedDone = false;

      const pushEvent = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const { events, rest } = parseCozeSseChunk(buffer);
          buffer = rest;

          for (const evt of events) {
            if (evt.type === "meta") {
              pushEvent("meta", { conversationId: evt.conversationId });
            } else if (evt.type === "delta") {
              pushEvent("delta", { content: evt.content });
            } else if (evt.type === "answer_done") {
              pushEvent("answer_done", { content: evt.content });
            } else if (evt.type === "follow_up") {
              pushEvent("follow_up", { content: evt.content });
            } else if (evt.type === "error") {
              pushEvent("error", { message: evt.message });
            } else if (evt.type === "done") {
              emittedDone = true;
              pushEvent("done", { conversationId: evt.conversationId });
            }
          }
        }

        if (buffer.trim()) {
          const { events } = parseCozeSseChunk(`${buffer}\n\n`);
          for (const evt of events) {
            if (evt.type === "delta") pushEvent("delta", { content: evt.content });
            else if (evt.type === "answer_done") pushEvent("answer_done", { content: evt.content });
            else if (evt.type === "follow_up") pushEvent("follow_up", { content: evt.content });
            else if (evt.type === "error") pushEvent("error", { message: evt.message });
            else if (evt.type === "done") {
              emittedDone = true;
              pushEvent("done", { conversationId: evt.conversationId });
            }
          }
        }

        if (!emittedDone) {
          pushEvent("done", {});
        }
        controller.close();
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          controller.close();
          return;
        }
        pushEvent("error", { message: "读取扣子回复流时中断" });
        controller.close();
      } finally {
        reader.releaseLock();
      }
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
