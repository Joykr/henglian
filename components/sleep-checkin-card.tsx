"use client";

import { DEFAULT_SLEEP_TARGET, sleepStreak } from "@/lib/checkins";
import { formatLocalDate } from "@/lib/dates";
import { createId } from "@/lib/format";
import { FlameIcon, MoonIcon } from "@/components/pictograms";
import { useStore } from "@/components/store";

/** 顶栏紧凑打卡：与主题开关并排，不抢训练主路径。 */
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
    <section data-testid="sleep-checkin" aria-label="早睡打卡" className="inline-flex items-center gap-1.5">
      <button
        type="button"
        data-testid="sleep-toggle"
        aria-pressed={Boolean(existing)}
        aria-label={existing ? "今日已打卡，点击取消" : "早睡打卡"}
        title={`早睡打卡 · 连续 ${streak} 天 · 目标 ${target} 前入睡`}
        onClick={toggle}
        className={`group relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium tracking-wide transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 ${existing ? "medal-checkin hover:brightness-105" : "checkin-idle hover:bg-primary/15"}`}
      >
        <MoonIcon className="size-3.5 shrink-0" />
        <span>{existing ? "已打卡" : "早睡打卡"}</span>
        {streak > 0 ? (
          <span className="inline-flex items-center gap-0.5 tabular-nums opacity-80" title={`连续早睡 ${streak} 天`}>
            <FlameIcon className="size-3" />
            {streak}
          </span>
        ) : null}
      </button>
    </section>
  );
}
