"use client";

import { formatLocalDate } from "@/lib/dates";
import { ModeIcon } from "@/components/marks";
import { useStore } from "@/components/store";

export function ModePanel() {
  const { state, dispatch } = useStore();
  const todayKey = formatLocalDate(new Date());
  const mode = state.settings.mode;

  return (
    <section aria-label="训练模式" className="min-w-0 shrink-0">
      <div
        role="group"
        aria-label="默认模式"
        data-mode={mode}
        className="mode-switch"
      >
        <span aria-hidden="true" className="mode-switch-thumb" />
        {(["home", "travel"] as const).map((item) => {
          const selected = mode === item;
          return (
            <button
              key={item}
              type="button"
              aria-pressed={selected}
              aria-label={item === "home" ? "默认使用居家版" : "默认使用出差版"}
              title={item === "home" ? "从今天起居家，可用哑铃" : "从今天起出差，只用徒手"}
              data-item={item}
              data-active={selected}
              className="mode-switch-option focus-visible:outline-2 focus-visible:outline-offset-2"
              onClick={() => dispatch({ type: "set-default-mode", mode: item, today: todayKey })}
            >
              <ModeIcon mode={item} colored={selected} className="h-5 w-7 shrink-0 sm:h-6 sm:w-8" />
              <span className="whitespace-nowrap">{item === "home" ? "居家" : "出差"}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
