"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { MascotAvatar } from "@/components/assistant-mascot";
import { useAssistant } from "@/components/assistant-provider";
import {
  canShowTip,
  pickTip,
  TIP_COLLAPSE_MS,
  TIP_DELAY_MS,
  TIP_VISIBLE_MS,
  type SceneTip,
} from "@/lib/assistant-tips";

const SEEN_KEY_PREFIX = "henglian_assistant_tip_seen_v1_";
const MUTED_KEY = "henglian_assistant_tip_muted_v1";

type Phase = "hidden" | "open" | "closing";

function readStorage(key: string, scope: "session" | "local"): string | null {
  if (typeof window === "undefined") return null;
  try {
    return (scope === "session" ? window.sessionStorage : window.localStorage).getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string, scope: "session" | "local") {
  if (typeof window === "undefined") return;
  try {
    (scope === "session" ? window.sessionStorage : window.localStorage).setItem(key, value);
  } catch {
    // 忽略隐私模式下的存储异常
  }
}

function TipText({ tip }: { tip: SceneTip }) {
  if (!tip.highlight || !tip.text.includes(tip.highlight)) {
    return <>{tip.text}</>;
  }
  const [before, after] = tip.text.split(tip.highlight);
  const accentClass = tip.accent === "amber" ? "assistant-orb-tip-amber" : "assistant-orb-tip-sage";
  return (
    <>
      {before}
      <span className={accentClass}>{tip.highlight}</span>
      {after}
    </>
  );
}

export function AssistantFloat() {
  const pathname = usePathname();
  const router = useRouter();
  const { sceneFocus, streaming } = useAssistant();

  const hidden = pathname === "/login" || pathname.startsWith("/assistant");
  const [phase, setPhase] = useState<Phase>("hidden");
  const [tip, setTip] = useState<SceneTip | null>(null);
  const [muted, setMuted] = useState(false);
  const [docked, setDocked] = useState(false);

  const sceneFocusRef = useRef(sceneFocus);
  sceneFocusRef.current = sceneFocus;
  const openTimerRef = useRef<number | null>(null);
  const collapseTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const pressTimerRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);

  const clearTimers = useCallback(() => {
    for (const ref of [openTimerRef, collapseTimerRef, closeTimerRef]) {
      if (ref.current !== null) {
        window.clearTimeout(ref.current);
        ref.current = null;
      }
    }
  }, []);

  // 恢复本会话静音状态；页面切换时重新排程气泡。
  useEffect(() => {
    setMuted(readStorage(MUTED_KEY, "session") === "1");
  }, []);

  useEffect(() => {
    clearTimers();
    setPhase("hidden");
    setTip(null);
    if (hidden) return;

    if (readStorage(MUTED_KEY, "session") === "1") {
      setMuted(true);
      return;
    }

    openTimerRef.current = window.setTimeout(() => {
      const seenKey = `${SEEN_KEY_PREFIX}${pathname}`;
      const seenRaw = readStorage(seenKey, "local");
      const seenAt = seenRaw === null ? Number.NaN : Number(seenRaw);
      if (!canShowTip(seenRaw === null ? null : seenAt, Date.now())) return;

      const nextTip = pickTip(pathname, sceneFocusRef.current, new Date());
      writeStorage(seenKey, String(Date.now()), "local");
      setTip(nextTip);
      setPhase("open");

      collapseTimerRef.current = window.setTimeout(() => {
        setPhase("closing");
        closeTimerRef.current = window.setTimeout(() => setPhase("hidden"), TIP_COLLAPSE_MS);
      }, TIP_VISIBLE_MS);
    }, TIP_DELAY_MS);

    return clearTimers;
  }, [clearTimers, hidden, pathname]);

  // 向下滚动时贴边半隐藏，停住后恢复。
  useEffect(() => {
    if (hidden) return;
    let lastY = window.scrollY;
    const onScroll = () => {
      const currentY = window.scrollY;
      if (currentY > lastY + 2) {
        setDocked(true);
        if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = window.setTimeout(() => setDocked(false), 700);
      }
      lastY = currentY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
    };
  }, [hidden]);

  useEffect(() => () => {
    clearTimers();
    if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current);
  }, [clearTimers]);

  const silence = useCallback(() => {
    writeStorage(MUTED_KEY, "1", "session");
    setMuted(true);
    suppressClickRef.current = true;
    clearTimers();
    setPhase((current) => (current === "hidden" ? "hidden" : "closing"));
    closeTimerRef.current = window.setTimeout(() => setPhase("hidden"), TIP_COLLAPSE_MS);
  }, [clearTimers]);

  function handleBubblePointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
    suppressClickRef.current = false;
    if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current);
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = null;
      silence();
    }, 550);
  }

  function handleBubblePointerMove(event: React.PointerEvent<HTMLButtonElement>) {
    const start = pointerStartRef.current;
    if (!start || pressTimerRef.current === null) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (dx < -42 && Math.abs(dy) < 36) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
      silence();
    }
  }

  function handleBubblePointerUp() {
    pointerStartRef.current = null;
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  }

  function handleBubbleClick() {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (!tip) return;
    clearTimers();
    setPhase("hidden");
    router.push(`/assistant?ask=${encodeURIComponent(tip.prompt)}`);
  }

  if (hidden) return null;

  return (
    <div
      className={`assistant-orb fixed bottom-24 right-4 z-40 flex items-center gap-2 lg:bottom-7 lg:right-7 ${docked ? "assistant-orb-docked" : ""}`}
      data-docked={docked ? "true" : "false"}
    >
      {phase !== "hidden" && tip ? (
        <button
          type="button"
          data-testid="assistant-tip-bubble"
          aria-label={`小衡提示：${tip.text}，点击向衡练助手提问`}
          title="点击提问 · 长按或左滑可静音"
          onClick={handleBubbleClick}
          onPointerDown={handleBubblePointerDown}
          onPointerMove={handleBubblePointerMove}
          onPointerUp={handleBubblePointerUp}
          onPointerCancel={handleBubblePointerUp}
          className={`assistant-orb-bubble max-w-[min(18rem,calc(100vw-6rem))] rounded-2xl px-3 py-2 text-left text-[12.5px] font-medium leading-snug ${phase === "closing" ? "assistant-orb-bubble-closing" : ""}`}
        >
          <span className="block truncate whitespace-nowrap">
            <TipText tip={tip} />
          </span>
        </button>
      ) : null}

      <button
        type="button"
        data-testid="assistant-orb-trigger"
        aria-label={muted ? "小衡提示已静音，点击进入衡练助手" : "进入衡练助手自由对话"}
        title={muted ? "提示已静音 · 点击进入衡练助手" : "进入衡练助手"}
        onClick={() => {
          clearTimers();
          setPhase("hidden");
          router.push("/assistant");
        }}
        className="assistant-orb-avatar relative flex size-12 shrink-0 items-center justify-center rounded-full"
      >
        <MascotAvatar active={streaming} className="size-11" />
        {muted ? (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 size-3 rounded-full border border-primary/40 bg-background"
          />
        ) : null}
      </button>
    </div>
  );
}
