"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "@/components/auth-provider";
import { type MascotMood } from "@/components/assistant-mascot";
import { useStore } from "@/components/store";
import type { SessionFocus } from "@/lib/programs";
import {
  buildTrainingContextPrompt,
  COZE_STORE_AGENT_URL,
  DEFAULT_COZE_BOT_ID,
  type AssistantMessage,
} from "@/lib/coze";
import { formatLocalDate } from "@/lib/dates";
import { createId } from "@/lib/format";

const STORAGE_PREFIX = "henglian_assistant_v1_";
const TOKEN_STORAGE_KEY = "henglian_coze_token_v1";
const MAX_MESSAGES = 40;

interface PersistedConversation {
  messages: AssistantMessage[];
  conversationId: string;
  useTrainingContext: boolean;
}

interface AssistantContextValue {
  messages: AssistantMessage[];
  conversationId: string;
  followUps: string[];
  streaming: boolean;
  error: string | null;
  errorNeedsToken: boolean;
  statusLoaded: boolean;
  serverConfigured: boolean;
  botId: string;
  storeUrl: string;
  localToken: string;
  isReady: boolean;
  useTrainingContext: boolean;
  widgetOpen: boolean;
  mascotMood: MascotMood;
  /** 今日页当前选中的训练部位，供悬浮球按场景匹配提示语。 */
  sceneFocus: SessionFocus | null;
  setSceneFocus: (focus: SessionFocus | null) => void;
  setWidgetOpen: (open: boolean) => void;
  setInputActive: (active: boolean) => void;
  setUseTrainingContext: (value: boolean) => void;
  setLocalToken: (token: string) => void;
  clearLocalToken: () => void;
  sendMessage: (rawText: string) => Promise<void>;
  stopStreaming: () => void;
  resetConversation: () => void;
  retryLast: () => Promise<void>;
}

const AssistantContext = createContext<AssistantContextValue | null>(null);

function storageKeyFor(userId?: string): string {
  return `${STORAGE_PREFIX}${userId || "guest"}`;
}

function readPersisted(key: string): PersistedConversation {
  if (typeof window === "undefined") {
    return { messages: [], conversationId: "", useTrainingContext: true };
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { messages: [], conversationId: "", useTrainingContext: true };
    const parsed = JSON.parse(raw) as Partial<PersistedConversation>;
    const messages = Array.isArray(parsed.messages)
      ? parsed.messages.filter(
          (item): item is AssistantMessage =>
            Boolean(item) &&
            typeof item.id === "string" &&
            (item.role === "user" || item.role === "assistant") &&
            typeof item.content === "string",
        )
      : [];
    return {
      messages: messages.slice(-MAX_MESSAGES),
      conversationId: typeof parsed.conversationId === "string" ? parsed.conversationId : "",
      useTrainingContext:
        typeof parsed.useTrainingContext === "boolean" ? parsed.useTrainingContext : true,
    };
  } catch {
    return { messages: [], conversationId: "", useTrainingContext: true };
  }
}

function readStoredToken(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY)?.trim() ?? "";
  } catch {
    return "";
  }
}

export function AssistantProvider({ children }: { children: React.ReactNode }) {
  const { user, ready: authReady } = useAuth();
  const { state } = useStore();

  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [conversationId, setConversationId] = useState("");
  const [useTrainingContext, setUseTrainingContextState] = useState(true);
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);

  const [followUps, setFollowUps] = useState<string[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorNeedsToken, setErrorNeedsToken] = useState(false);

  const [statusLoaded, setStatusLoaded] = useState(false);
  const [serverConfigured, setServerConfigured] = useState(false);
  const [botId, setBotId] = useState(DEFAULT_COZE_BOT_ID);
  const [storeUrl, setStoreUrl] = useState(COZE_STORE_AGENT_URL);
  const [localToken, setLocalTokenState] = useState("");
  const [widgetOpen, setWidgetOpen] = useState(false);
  const [sceneFocus, setSceneFocus] = useState<SessionFocus | null>(null);
  const [inputActive, setInputActiveState] = useState(false);
  const [justFinished, setJustFinished] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const streamingRef = useRef(false);
  const cheerTimerRef = useRef<number | null>(null);

  const clearCheerTimer = useCallback(() => {
    if (cheerTimerRef.current !== null) {
      window.clearTimeout(cheerTimerRef.current);
      cheerTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearCheerTimer(), [clearCheerTimer]);

  const storageKey = storageKeyFor(user?.id);

  // 读取本地保存的对话与浏览器端令牌
  useEffect(() => {
    if (!authReady) return;
    const restored = readPersisted(storageKey);
    setMessages(restored.messages);
    setConversationId(restored.conversationId);
    setUseTrainingContextState(restored.useTrainingContext);
    setHydratedKey(storageKey);
    setLocalTokenState(readStoredToken());
  }, [authReady, storageKey]);

  // 对话变化时持久化到本地（流式结束后同步落盘）
  useEffect(() => {
    if (hydratedKey !== storageKey || streaming) return;
    try {
      const payload: PersistedConversation = {
        messages: messages.slice(-MAX_MESSAGES),
        conversationId,
        useTrainingContext,
      };
      window.localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // 忽略存储配额限制
    }
  }, [conversationId, hydratedKey, messages, storageKey, streaming, useTrainingContext]);

  // 查询服务端是否已配置 COZE_API_TOKEN
  useEffect(() => {
    if (!authReady || !user) {
      setStatusLoaded(false);
      return;
    }
    let cancelled = false;
    void fetch("/api/assistant/status", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          configured?: boolean;
          botId?: string;
          storeUrl?: string;
        };
      })
      .then((data) => {
        if (cancelled || !data) return;
        setServerConfigured(Boolean(data.configured));
        if (data.botId) setBotId(data.botId);
        if (data.storeUrl) setStoreUrl(data.storeUrl);
        setStatusLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setStatusLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const setLocalToken = useCallback((token: string) => {
    const trimmed = token.trim();
    setLocalTokenState(trimmed);
    setError(null);
    setErrorNeedsToken(false);
    try {
      if (trimmed) window.localStorage.setItem(TOKEN_STORAGE_KEY, trimmed);
      else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // 忽略存储异常
    }
  }, []);

  const clearLocalToken = useCallback(() => {
    setLocalToken("");
  }, [setLocalToken]);

  const setUseTrainingContext = useCallback((value: boolean) => {
    setUseTrainingContextState(value);
  }, []);

  const setInputActive = useCallback((active: boolean) => {
    setInputActiveState(active);
  }, []);

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const resetConversation = useCallback(() => {
    clearCheerTimer();
    setJustFinished(false);
    abortRef.current?.abort();
    abortRef.current = null;
    streamingRef.current = false;
    setStreaming(false);
    setMessages([]);
    setConversationId("");
    setFollowUps([]);
    setError(null);
    setErrorNeedsToken(false);
  }, [clearCheerTimer]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || streamingRef.current) return;

      clearCheerTimer();
      setJustFinished(false);

      const nowIso = new Date().toISOString();
      const userMsg: AssistantMessage = {
        id: createId("msg"),
        role: "user",
        content: text,
        createdAt: nowIso,
      };
      const assistantMsgId = createId("msg");
      const assistantPlaceholder: AssistantMessage = {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        createdAt: nowIso,
      };

      streamingRef.current = true;
      setStreaming(true);
      setError(null);
      setErrorNeedsToken(false);
      setFollowUps([]);
      setMessages((prev) => [...prev, userMsg, assistantPlaceholder].slice(-MAX_MESSAGES));

      const controller = new AbortController();
      abortRef.current = controller;

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (!serverConfigured && localToken) {
        headers["x-coze-token"] = localToken;
      }

      const context =
        useTrainingContext && !conversationId
          ? buildTrainingContextPrompt(state, formatLocalDate(new Date()))
          : undefined;

      let receivedContent = "";
      let streamErrored = false;
      let streamAborted = false;

      const updateAssistant = (nextContent: string, isError = false) => {
        setMessages((prev) =>
          prev.map((item) =>
            item.id === assistantMsgId
              ? { ...item, content: nextContent, error: isError || undefined }
              : item,
          ),
        );
      };

      const dropEmptyPlaceholder = () => {
        setMessages((prev) =>
          prev.filter((item) => !(item.id === assistantMsgId && !item.content.trim())),
        );
      };

      try {
        const res = await fetch("/api/assistant/chat", {
          method: "POST",
          headers,
          body: JSON.stringify({
            message: text,
            conversationId: conversationId || undefined,
            context,
            userId: user?.id ? `hl_${user.id.slice(0, 16)}` : "henglian_user",
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          let errPayload: { error?: string; code?: string } = {};
          try {
            errPayload = (await res.json()) as { error?: string; code?: string };
          } catch {
            errPayload = {};
          }
          const errMessage = errPayload.error || "发送失败，请稍后重试";
          streamErrored = true;
          dropEmptyPlaceholder();
          setError(errMessage);
          setErrorNeedsToken(errPayload.code === "MISSING_TOKEN" || res.status === 401);
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) {
          streamErrored = true;
          dropEmptyPlaceholder();
          setError("未收到响应数据流");
          return;
        }

        const decoder = new TextDecoder();
        let buffer = "";

        const handleNormalizedFrame = (frame: string) => {
          let eventName = "";
          const dataLines: string[] = [];
          for (const line of frame.split("\n")) {
            if (line.startsWith("event:")) eventName = line.slice(6).trim();
            else if (line.startsWith("data:")) dataLines.push(line.slice(5).trimStart());
          }
          const dataStr = dataLines.join("\n").trim();
          if (!eventName || !dataStr) return;

          let payload: Record<string, unknown>;
          try {
            payload = JSON.parse(dataStr) as Record<string, unknown>;
          } catch {
            return;
          }

          if (eventName === "meta" && typeof payload.conversationId === "string") {
            setConversationId(payload.conversationId);
          } else if (eventName === "delta" && typeof payload.content === "string") {
            receivedContent += payload.content;
            updateAssistant(receivedContent);
          } else if (eventName === "answer_done" && typeof payload.content === "string") {
            if (!receivedContent) {
              receivedContent = payload.content;
              updateAssistant(receivedContent);
            }
          } else if (eventName === "follow_up" && typeof payload.content === "string") {
            const suggestion = payload.content.trim();
            if (suggestion) {
              setFollowUps((prev) =>
                prev.includes(suggestion) ? prev : [...prev, suggestion].slice(0, 3),
              );
            }
          } else if (eventName === "error" && typeof payload.message === "string") {
            streamErrored = true;
            setError(payload.message);
            if (!receivedContent) {
              dropEmptyPlaceholder();
            }
          } else if (eventName === "done" && typeof payload.conversationId === "string") {
            if (payload.conversationId) setConversationId(payload.conversationId);
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.replace(/\r\n/g, "\n").split("\n\n");
          buffer = parts.pop() ?? "";
          for (const part of parts) {
            handleNormalizedFrame(part);
          }
        }

        if (buffer.trim()) {
          handleNormalizedFrame(buffer.trim());
        }

        if (!receivedContent.trim()) {
          dropEmptyPlaceholder();
        } else if (!streamErrored) {
          setJustFinished(true);
          cheerTimerRef.current = window.setTimeout(() => {
            setJustFinished(false);
            cheerTimerRef.current = null;
          }, 2500);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          streamAborted = true;
          if (!receivedContent.trim()) {
            dropEmptyPlaceholder();
          }
        } else {
          streamErrored = true;
          dropEmptyPlaceholder();
          setError("网络请求失败，请稍后重试");
        }
      } finally {
        if (streamAborted || streamErrored) {
          clearCheerTimer();
          setJustFinished(false);
        }
        abortRef.current = null;
        streamingRef.current = false;
        setStreaming(false);
      }
    },
    [clearCheerTimer, conversationId, localToken, serverConfigured, state, useTrainingContext, user?.id],
  );

  const retryLast = useCallback(async () => {
    const lastUser = [...messages].reverse().find((item) => item.role === "user");
    if (!lastUser) return;
    await sendMessage(lastUser.content);
  }, [messages, sendMessage]);

  const isReady = serverConfigured || Boolean(localToken);

  const lastMessage = messages[messages.length - 1];
  const waitingFirstDelta =
    streaming && lastMessage?.role === "assistant" && !lastMessage.content;

  const mascotMood: MascotMood = streaming
    ? waitingFirstDelta
      ? "thinking"
      : "talking"
    : error
      ? "comfort"
      : justFinished
        ? "cheer"
        : inputActive
          ? "listening"
          : "idle";

  const value = useMemo<AssistantContextValue>(
    () => ({
      messages,
      conversationId,
      followUps,
      streaming,
      error,
      errorNeedsToken,
      statusLoaded,
      serverConfigured,
      botId,
      storeUrl,
      localToken,
      isReady,
      useTrainingContext,
      widgetOpen,
      mascotMood,
      sceneFocus,
      setSceneFocus,
      setWidgetOpen,
      setInputActive,
      setUseTrainingContext,
      setLocalToken,
      clearLocalToken,
      sendMessage,
      stopStreaming,
      resetConversation,
      retryLast,
    }),
    [
      botId,
      clearLocalToken,
      conversationId,
      error,
      errorNeedsToken,
      followUps,
      isReady,
      localToken,
      mascotMood,
      messages,
      resetConversation,
      retryLast,
      sceneFocus,
      sendMessage,
      serverConfigured,
      setInputActive,
      setLocalToken,
      setUseTrainingContext,
      statusLoaded,
      stopStreaming,
      storeUrl,
      streaming,
      useTrainingContext,
      widgetOpen,
    ],
  );

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}

export function useAssistant(): AssistantContextValue {
  const value = useContext(AssistantContext);
  if (!value) throw new Error("AssistantProvider 未挂载");
  return value;
}
