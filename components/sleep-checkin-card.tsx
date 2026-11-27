"use client";

import { DEFAULT_SLEEP_TARGET, sleepStreak } from "@/lib/checkins";
import { formatLocalDate } from "@/lib/dates";
import { createId } from "@/lib/format";
import { CheckIcon, FlameIcon, MoonIcon } from "@/components/pictograms";
import { useStore } from "@/components/store";

export function SleepCheckinCard() {
  const { state, dispatch } = useStore();
  const today = formatLocalDate(new Date());
  const existing = state.checkins.find((item) => item.date === today);
  const streak = sleepStreak(state.checkins, today);
  const target = state.settings.sleepTarget ?? DEFAULT_SLEEP_TARGET;

  function toggle() {
    if (existing) {
      dispatch({ type: "delete-checkin", id: existing.id });
      return;
    }
    dispatch({
      type: "checkin-sleep",
      checkin: {
        id: createId("slp"),
        date: today,
        bedtime: target,
        target,
        note: "",
        createdAt: new Date().toISOString(),
      },
      today,
    });
  }

  return (
    <section data-testid="sleep-checkin" aria-label="早睡打卡" className="flex min-w-0 flex-1 flex-col items-end gap-1.5">
      <button
        type="button"
        data-testid="sleep-toggle"
        aria-pressed={Boolean(existing)}
        aria-label={existing ? "今日已打卡，点击取消" : "打卡早睡"}
        onClick={toggle}
        className={`group relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 ${existing ? "medal-checkin hover:brightness-105" : "checkin-idle hover:bg-primary/15"}`}
      >
        {existing ? <CheckIcon className="size-3.5" /> : <MoonIcon className="size-3.5" />}
        <span>{existing ? "已打卡" : "打卡早睡"}</span>
        {existing ? (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-[oklch(0.86_0.17_145)] shadow-[0_0_8px_oklch(0.86_0.17_145/0.85)] ring-2 ring-background"
          />
        ) : null}
      </button>
      <span
        className="flex min-w-0 items-center gap-1.5 pr-0.5"
        title={`早睡打卡 · 连续 ${streak} 天 · 目标 ${target} 前入睡`}
      >
        <MoonIcon className="size-[14px] shrink-0 text-primary" />
        <span className="inline-flex items-center gap-0.5 whitespace-nowrap text-[11px] font-medium tabular-nums text-foreground/75">
          <FlameIcon className="size-3 shrink-0 text-primary" />
          {streak}
        </span>
      </span>
    </section>
  );
}
