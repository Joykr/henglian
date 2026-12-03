"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AssistantChat } from "@/components/assistant-chat";
import { AssistantMascot, MASCOT_MOOD_LABEL } from "@/components/assistant-mascot";
import { useAssistant } from "@/components/assistant-provider";
import { CloseIcon, ExpandIcon, NewChatIcon } from "@/components/pictograms";

export function AssistantFloat() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    messages,
    streaming,
    mascotMood,
    widgetOpen,
    setWidgetOpen,
    resetConversation,
  } = useAssistant();

  const hidden = pathname === "/login" || pathname.startsWith("/assistant");

  useEffect(() => {
    if (!widgetOpen || hidden) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setWidgetOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hidden, setWidgetOpen, widgetOpen]);

  if (hidden) return null;

  if (!widgetOpen) {
    return (
      <button
        type="button"
        data-testid="assistant-float-trigger"
        aria-label="打开衡练助手"
        title="打开衡练助手"
        onClick={() => setWidgetOpen(true)}
        className="assistant-float-trigger fixed right-4 bottom-24 z-40 inline-flex h-11 items-center gap-2 rounded-full pl-2 pr-4 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 lg:right-7 lg:bottom-7"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-background/95 p-0.5 shadow-sm">
          <AssistantMascot mood={mascotMood} size={26} />
        </span>
        <span>衡练助手</span>
        {streaming ? (
          <span
            aria-hidden="true"
            className="size-2 animate-pulse rounded-full bg-[oklch(0.86_0.17_145)]"
          />
        ) : null}
      </button>
    );
  }

  return (
    <aside
      data-testid="assistant-float-panel"
      aria-label="衡练助手浮框"
      className="assistant-float-panel fixed right-4 bottom-24 z-50 flex h-[min(72dvh,36rem)] w-[min(calc(100vw-2rem),24rem)] flex-col overflow-hidden rounded-3xl animate-in fade-in-0 zoom-in-95 duration-150 lg:right-7 lg:bottom-7"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-foreground/[0.06] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-primary/10">
            <AssistantMascot mood={mascotMood} size={32} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight text-foreground">衡练助手</p>
            <p className="truncate text-[10.5px] leading-tight text-muted-foreground">
              {MASCOT_MOOD_LABEL[mascotMood]}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {messages.length > 0 ? (
            <button
              type="button"
              aria-label="新对话"
              title="新对话"
              disabled={streaming}
              onClick={resetConversation}
              className="inline-flex size-8 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-40"
            >
              <NewChatIcon className="size-4" />
            </button>
          ) : null}
          <button
            type="button"
            aria-label="全屏打开衡练助手"
            title="全屏打开"
            onClick={() => {
              setWidgetOpen(false);
              router.push("/assistant");
            }}
            className="inline-flex size-8 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ExpandIcon className="size-4" />
          </button>
          <button
            type="button"
            aria-label="收起衡练助手浮框"
            title="收起"
            onClick={() => setWidgetOpen(false)}
            className="inline-flex size-8 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <CloseIcon className="size-4" />
          </button>
        </div>
      </header>

      <AssistantChat variant="floating" />
    </aside>
  );
}
