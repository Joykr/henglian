"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AssistantMascot,
  MASCOT_MOOD_LABEL,
  type MascotMood,
} from "@/components/assistant-mascot";
import { useAssistant } from "@/components/assistant-provider";
import {
  CheckIcon,
  CopyIcon,
  NewChatIcon,
  SendIcon,
  StopIcon,
} from "@/components/pictograms";
import { Button } from "@/components/ui/button";

const QUICK_PROMPTS = [
  "出差没有器械时，怎么把背练到位？",
  "做哑铃推举时肩膀前侧酸痛怎么调整？",
  "腿还酸着，今天该练别的部位还是休息？",
  "帮我按当前目标安排本周训练和饮食重点",
];

const POKE_MOODS: { mood: MascotMood; label: string }[] = [
  { mood: "cheer", label: "一起动起来！" },
  { mood: "idle", label: "元气就绪" },
  { mood: "comfort", label: "累了就好好休息～" },
];

function renderInline(text: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={idx} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <code key={idx}>{part.slice(1, -1)}</code>;
    }
    return <span key={idx}>{part}</span>;
  });
}

function AssistantMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    if (!trimmed) {
      index += 1;
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const Tag = headingMatch[1].length <= 2 ? "h3" : "h4";
      blocks.push(
        <Tag key={`h-${index}`} className="text-[14px] leading-snug">
          {renderInline(headingMatch[2])}
        </Tag>,
      );
      index += 1;
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (index < lines.length && /^[-*]\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^[-*]\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ul key={`ul-${index}`}>
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (index < lines.length && /^\d+\.\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^\d+\.\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ol key={`ol-${index}`}>
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    const paraLines: string[] = [];
    while (
      index < lines.length &&
      lines[index].trim() &&
      !/^#{1,4}\s+/.test(lines[index].trim()) &&
      !/^[-*]\s+/.test(lines[index].trim()) &&
      !/^\d+\.\s+/.test(lines[index].trim())
    ) {
      paraLines.push(lines[index].trim());
      index += 1;
    }
    blocks.push(
      <p key={`p-${index}`} className="whitespace-pre-wrap">
        {renderInline(paraLines.join("\n"))}
      </p>,
    );
  }

  return <div className="assistant-prose text-[13.5px] leading-relaxed text-foreground/90">{blocks}</div>;
}

export function AssistantChat({ variant }: { variant: "page" | "floating" }) {
  const {
    messages,
    followUps,
    streaming,
    error,
    mascotMood,
    useTrainingContext,
    setUseTrainingContext,
    setInputActive,
    sendMessage,
    stopStreaming,
    resetConversation,
    retryLast,
  } = useAssistant();

  const [input, setInput] = useState("");
  const [focused, setFocused] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pokeIndex, setPokeIndex] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const pokeTimerRef = useRef<number | null>(null);
  const autoPromptSentRef = useRef(false);

  const isFloating = variant === "floating";

  // 从悬浮球气泡跳转过来时，把提示转成快捷提问自动发送一次。
  useEffect(() => {
    if (variant !== "page" || autoPromptSentRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const ask = params.get("ask")?.trim();
    if (!ask) return;
    autoPromptSentRef.current = true;
    params.delete("ask");
    const rest = params.toString();
    window.history.replaceState(null, "", rest ? `/assistant?${rest}` : "/assistant");
    void sendMessage(ask);
  }, [sendMessage, variant]);

  useEffect(() => {
    setInputActive(focused || input.trim().length > 0);
  }, [focused, input, setInputActive]);

  useEffect(() => {
    return () => {
      setInputActive(false);
      if (pokeTimerRef.current !== null) {
        window.clearTimeout(pokeTimerRef.current);
      }
    };
  }, [setInputActive]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, followUps, streaming]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, isFloating ? 96 : 132)}px`;
  }, [input, isFloating]);

  async function handleSend(textOverride?: string) {
    const target = (textOverride ?? input).trim();
    if (!target || streaming) return;
    if (!textOverride) setInput("");
    await sendMessage(target);
  }

  function handlePokeMascot() {
    if (pokeTimerRef.current !== null) {
      window.clearTimeout(pokeTimerRef.current);
    }
    const nextIdx = pokeIndex === null ? 0 : (pokeIndex + 1) % POKE_MOODS.length;
    setPokeIndex(nextIdx);
    pokeTimerRef.current = window.setTimeout(() => {
      setPokeIndex(null);
      pokeTimerRef.current = null;
    }, 2000);
  }

  async function copyReply(id: string, content: string) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // 忽略剪贴板权限限制
    }
  }

  const poked = pokeIndex !== null ? POKE_MOODS[pokeIndex] : null;
  const welcomeMood: MascotMood =
    mascotMood !== "idle" ? mascotMood : poked ? poked.mood : "idle";
  const welcomeStatusLabel =
    mascotMood !== "idle"
      ? MASCOT_MOOD_LABEL[mascotMood]
      : poked
        ? poked.label
        : MASCOT_MOOD_LABEL.idle;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${isFloating ? "space-y-3 px-3.5 py-3.5" : "space-y-4 px-4 py-5 sm:px-6"}`}
      >
        {messages.length === 0 ? (
          <div className={isFloating ? "space-y-3 py-1" : "mx-auto max-w-xl space-y-4 py-4"}>
            <div className={`flex ${isFloating ? "items-center gap-3" : "flex-col items-center gap-3 text-center sm:flex-row sm:items-start sm:gap-4 sm:text-left"}`}>
              <button
                type="button"
                aria-label="点一点小衡互动"
                onClick={handlePokeMascot}
                className="group relative flex shrink-0 flex-col items-center gap-1 rounded-2xl p-1 transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <AssistantMascot mood={welcomeMood} size={isFloating ? 58 : 76} />
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10.5px] font-medium text-primary">
                  {welcomeStatusLabel}
                </span>
              </button>
              <div className="assistant-bubble-ai flex-1 rounded-2xl rounded-tl-md px-3.5 py-3 text-[13px] leading-relaxed text-foreground/85">
                <p className="font-medium text-foreground">你好，我是小衡，你的衡练助手</p>
                <p className="mt-1 text-muted-foreground">
                  可以问我动作发力技巧、居家/出差动作替换、酸痛恢复判断，或搭配你当前目标的饮食和周安排建议。
                </p>
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-muted-foreground">试试这样问</p>
              <div className={`grid gap-2 ${isFloating ? "grid-cols-1" : "sm:grid-cols-2"}`}>
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSend(prompt)}
                    className="assistant-quick-prompt rounded-2xl border border-foreground/8 bg-background/70 px-3 py-2.5 text-left text-[12.5px] leading-snug text-foreground/85 transition-colors hover:border-primary/35 hover:bg-primary/[0.05] active:scale-[0.99]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isUser = msg.role === "user";
            const isLast = idx === messages.length - 1;
            const waitingFirstDelta = !isUser && streaming && isLast && !msg.content;

            if (isUser) {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="assistant-bubble-user max-w-[84%] rounded-2xl rounded-tr-md bg-primary px-3.5 py-2.5 text-[13.5px] leading-relaxed text-primary-foreground shadow-[0_6px_16px_-10px_var(--primary)]">
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                </div>
              );
            }

            const bubbleMood: MascotMood = isLast
              ? waitingFirstDelta
                ? "thinking"
                : streaming
                  ? "talking"
                  : error
                    ? "comfort"
                    : mascotMood === "cheer"
                      ? "cheer"
                      : "idle"
              : "idle";

            return (
              <div key={msg.id} className="group flex items-start gap-2">
                <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-2xl bg-primary/10">
                  <AssistantMascot
                    mood={bubbleMood}
                    size={30}
                    animated={isLast && (streaming || Boolean(error) || mascotMood === "cheer")}
                  />
                </div>
                <div className="min-w-0 max-w-[88%] space-y-1">
                  <div className="assistant-bubble-ai rounded-2xl rounded-tl-md px-3.5 py-2.5">
                    {waitingFirstDelta ? (
                      <div className="flex items-center gap-1.5 py-1.5" aria-label="思考中">
                        <span className="assistant-dot" />
                        <span className="assistant-dot" />
                        <span className="assistant-dot" />
                      </div>
                    ) : (
                      <AssistantMarkdown content={msg.content} />
                    )}
                  </div>
                  {!waitingFirstDelta && msg.content && !(streaming && isLast) ? (
                    <div className="flex items-center gap-2 pl-1">
                      <button
                        type="button"
                        onClick={() => void copyReply(msg.id, msg.content)}
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <CheckIcon className="size-3 text-primary" />
                            已复制
                          </>
                        ) : (
                          <>
                            <CopyIcon className="size-3" />
                            复制
                          </>
                        )}
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })
        )}

        {!streaming && followUps.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 pl-10">
            {followUps.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => void handleSend(item)}
                className="assistant-followup rounded-full border border-primary/25 bg-primary/[0.06] px-3 py-1 text-[11.5px] text-primary transition-colors hover:bg-primary/12"
              >
                {item}
              </button>
            ))}
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
          >
            <span className="min-w-0 flex-1">{error}</span>
            <span className="flex shrink-0 items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                className="h-7 rounded-lg px-2 text-[11px]"
                onClick={() => void retryLast()}
              >
                重试
              </Button>
            </span>
          </div>
        ) : null}
      </div>

      <div
        className={`shrink-0 border-t border-foreground/[0.06] bg-background/50 ${isFloating ? "px-3 py-2.5" : "px-4 py-3 sm:px-6"}`}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <button
            type="button"
            aria-pressed={useTrainingContext}
            onClick={() => setUseTrainingContext(!useTrainingContext)}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
              useTrainingContext
                ? "bg-primary/12 text-primary"
                : "bg-secondary text-muted-foreground hover:text-foreground"
            }`}
            title="开启后会在新对话首句附带当前居家/出差模式、目标、近期训练次数等概况"
          >
            <span
              aria-hidden="true"
              className={`size-1.5 rounded-full ${useTrainingContext ? "bg-primary" : "bg-muted-foreground/50"}`}
            />
            附带我的训练概况
          </button>
          {variant === "page" && messages.length > 0 ? (
            <button
              type="button"
              disabled={streaming}
              onClick={resetConversation}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-40"
            >
              <NewChatIcon className="size-3" />
              新对话
            </button>
          ) : null}
        </div>

        <div className="flex items-end gap-2 rounded-2xl border border-foreground/10 bg-background px-3 py-2 focus-within:border-primary/45 focus-within:ring-2 focus-within:ring-primary/15">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
              event.preventDefault();
              void handleSend();
            }}
            placeholder={
              isFloating
                ? "有什么想问的，随时和我聊聊～"
                : "今天状态怎么样？训练、酸痛或休息都可以和我聊聊～"
            }
            aria-label="向衡练助手提问"
            className="max-h-32 min-h-[1.6rem] flex-1 resize-none border-0 bg-transparent py-0.5 text-[13.5px] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/75"
          />
          {streaming ? (
            <Button
              type="button"
              size="icon"
              variant="secondary"
              aria-label="停止生成"
              title="停止生成"
              className="size-8 shrink-0 rounded-xl"
              onClick={stopStreaming}
            >
              <StopIcon className="size-3.5" />
            </Button>
          ) : (
            <Button
              type="button"
              size="icon"
              aria-label="发送"
              title="发送"
              disabled={!input.trim()}
              className="size-8 shrink-0 rounded-xl"
              onClick={() => void handleSend()}
            >
              <SendIcon className="size-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
