"use client";

import { useMemo, useState } from "react";
import {
  BODY_METRIC_LABEL,
  BODY_METRIC_UNIT,
  bodyMetricSeries,
  type BodyMetricKey,
} from "@/lib/body-metrics";
import type { BodyMetric } from "@/lib/types";

const SERIES: BodyMetricKey[] = ["weightKg", "bodyFatPct", "muscleKg"];

const COLORS: Record<BodyMetricKey, string> = {
  weightKg: "var(--primary)",
  bodyFatPct: "oklch(0.55 0.12 40)",
  muscleKg: "oklch(0.48 0.08 230)",
  heightCm: "oklch(0.5 0.04 160)",
};

export function BodyMetricsChart({ metrics }: { metrics: readonly BodyMetric[] }) {
  const [active, setActive] = useState<BodyMetricKey>("weightKg");
  const points = useMemo(() => bodyMetricSeries(metrics, active), [active, metrics]);

  const chart = useMemo(() => {
    if (points.length === 0) return null;
    const width = 320;
    const height = 160;
    const padX = 12;
    const padY = 16;
    const values = points.map((item) => item.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const coords = points.map((item, index) => {
      const x = padX + (points.length === 1 ? (width - padX * 2) / 2 : (index / (points.length - 1)) * (width - padX * 2));
      const y = height - padY - ((item.value - min) / span) * (height - padY * 2);
      return { ...item, x, y };
    });
    const path = coords.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
    const area = `${path} L${coords[coords.length - 1].x.toFixed(1)} ${height - padY} L${coords[0].x.toFixed(1)} ${height - padY} Z`;
    return { width, height, coords, path, area, min, max };
  }, [points]);

  const latest = points[points.length - 1];
  const first = points[0];
  const delta = latest && first ? Math.round((latest.value - first.value) * 10) / 10 : null;

  return (
    <div className="body-chart">
      <div className="body-chart-tabs" role="tablist" aria-label="指标曲线">
        {SERIES.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active === key}
            data-active={active === key ? "true" : "false"}
            onClick={() => setActive(key)}
          >
            {BODY_METRIC_LABEL[key]}
          </button>
        ))}
      </div>

      {chart ? (
        <>
          <div className="mt-3 flex items-baseline justify-between gap-2 px-0.5">
            <p>
              <span className="font-digit text-2xl font-semibold tabular-nums text-primary">
                {latest?.value}
              </span>
              <span className="ml-1 text-xs text-muted-foreground">{BODY_METRIC_UNIT[active]}</span>
            </p>
            {delta != null && points.length > 1 ? (
              <p className={`text-xs font-medium ${delta > 0 ? "text-primary" : delta < 0 ? "text-muted-foreground" : "text-muted-foreground"}`}>
                {delta > 0 ? "+" : ""}{delta}{BODY_METRIC_UNIT[active]} · 较首条
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">共 {points.length} 次记录</p>
            )}
          </div>
          <svg
            viewBox={`0 0 ${chart.width} ${chart.height}`}
            className="mt-2 h-auto w-full"
            role="img"
            aria-label={`${BODY_METRIC_LABEL[active]}趋势`}
          >
            <defs>
              <linearGradient id={`body-fill-${active}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={COLORS[active]} stopOpacity="0.22" />
                <stop offset="100%" stopColor={COLORS[active]} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={chart.area} fill={`url(#body-fill-${active})`} />
            <path d={chart.path} fill="none" stroke={COLORS[active]} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            {chart.coords.map((point) => (
              <circle key={point.date} cx={point.x} cy={point.y} r="3.2" fill="var(--card)" stroke={COLORS[active]} strokeWidth="2" />
            ))}
          </svg>
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
            <span>{first?.date.slice(5)}</span>
            <span>{latest?.date.slice(5)}</span>
          </div>
        </>
      ) : (
        <p className="mt-6 px-1 pb-4 text-center text-sm text-muted-foreground">
          还没有{BODY_METRIC_LABEL[active]}记录，记一笔后这里会画出趋势。
        </p>
      )}
    </div>
  );
}
