"use client";

import { WorkoutRestMascot } from "@/components/marks";

export function DayStateSwitch({
  value,
  onChange,
  ariaLabel,
  restLabel = "休息",
  sportLabel = "锻炼",
  testId = "day-state-switch",
}: {
  value: "rest" | "sport";
  onChange: (next: "rest" | "sport") => void;
  ariaLabel: string;
  restLabel?: string;
  sportLabel?: string;
  testId?: string;
}) {
  const isSport = value === "sport";
  const prefix = testId.replace(/-switch$/, "");
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-testid={testId}
      data-state={value}
      className="day-state-switch"
    >
      <span aria-hidden="true" className="day-state-switch-thumb" />
      <button
        type="button"
        data-testid={`${prefix}-rest`}
        aria-pressed={!isSport}
        data-active={!isSport}
        className="day-state-switch-option focus-visible:outline-2 focus-visible:outline-offset-2"
        onClick={() => { if (isSport) onChange("rest"); }}
      >
        <WorkoutRestMascot kind="rest" colored={!isSport} className="h-5 w-6" />
        <span className="whitespace-nowrap">{restLabel}</span>
      </button>
      <button
        type="button"
        data-testid={`${prefix}-sport`}
        aria-pressed={isSport}
        data-active={isSport}
        className="day-state-switch-option focus-visible:outline-2 focus-visible:outline-offset-2"
        onClick={() => { if (!isSport) onChange("sport"); }}
      >
        <span className="whitespace-nowrap">{sportLabel}</span>
        <WorkoutRestMascot kind="sport" colored={isSport} className="h-5 w-6" />
      </button>
    </div>
  );
}
