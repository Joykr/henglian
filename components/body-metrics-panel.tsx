"use client";

import { useEffect, useMemo, useState } from "react";
import { BodyMetricsChart } from "@/components/body-metrics-chart";
import { AddIcon, ChartIcon, EditIcon, TrashIcon } from "@/components/pictograms";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useStore } from "@/components/store";
import {
  calcBmi,
  formatMetric,
  latestBodyMetric,
  sortedBodyMetrics,
  validateBodyMetricInput,
  type BodyMetricInput,
} from "@/lib/body-metrics";
import { calcBmr, formatKcal } from "@/lib/calories";
import { formatLocalDate } from "@/lib/dates";
import type { BodyMetric } from "@/lib/types";

export function BodyMetricsPanel() {
  const { state, dispatch } = useStore();
  const metrics = state.bodyMetrics ?? [];
  const latest = latestBodyMetric(metrics);
  const heightCm = latest?.heightCm || state.settings.heightCm || undefined;
  const weightKg = latest?.weightKg;
  const muscleKg = latest?.muscleKg;
  const bodyFatPct = latest?.bodyFatPct;
  const bmi = calcBmi(weightKg, heightCm);
  const bmr = calcBmr(weightKg, bodyFatPct);
  const [formOpen, setFormOpen] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  const [editing, setEditing] = useState<BodyMetric | null>(null);

  const recent = useMemo(() => sortedBodyMetrics(metrics).slice(-5).reverse(), [metrics]);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(metric: BodyMetric) {
    setEditing(metric);
    setFormOpen(true);
  }

  return (
    <section className="soft-card rounded-3xl px-5 py-5 sm:px-6" aria-labelledby="mine-body-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="mine-body-title" className="font-heading text-lg font-semibold tracking-tight">体态指标</h2>
          <p className="mt-1 text-[12px] text-muted-foreground">
            {latest ? `最近一次 · ${latest.date}` : "记录身高体重与体成分变化"}
          </p>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button
            type="button"
            className="mine-action-btn"
            aria-label="查看趋势曲线"
            title="趋势曲线"
            onClick={() => setChartOpen(true)}
          >
            <ChartIcon className="size-3.5" />
            曲线
          </button>
          <button type="button" className="mine-action-btn" onClick={openCreate}>
            <AddIcon className="size-3.5" />
            记一笔
          </button>
        </div>
      </div>

      <div className="mine-stats mt-4">
        <MetricStat label="体重" value={formatMetric(weightKg, "kg")} />
        <MetricStat label="体脂" value={formatMetric(bodyFatPct, "%")} />
        <MetricStat label="肌肉" value={formatMetric(muscleKg, "kg")} />
        <MetricStat label="身高" value={formatMetric(heightCm, "cm")} />
      </div>
      {bmr != null || (weightKg != null && bodyFatPct == null) || bmi != null ? (
        <div className="mt-3 space-y-1 text-[12px] text-muted-foreground">
          {bmr != null ? (
            <p>
              基础热量{" "}
              <span className="font-digit font-semibold tabular-nums text-foreground/80">{formatKcal(bmr)}</span>
              {" "}kcal/天
              <span className="mx-1.5 text-foreground/20">·</span>
              按体重与体脂估算
            </p>
          ) : weightKg != null ? (
            <p>填写体脂率后可估算基础热量</p>
          ) : null}
          {bmi != null ? (
            <p>
              BMI <span className="font-digit font-semibold tabular-nums text-foreground/80">{bmi}</span>
              <span className="mx-1.5 text-foreground/20">·</span>
              仅供参考，不是医学诊断
            </p>
          ) : null}
        </div>
      ) : null}

      {recent.length > 0 ? (
        <ul className="mt-4 space-y-2 border-t border-foreground/[0.06] pt-3">
          {recent.map((item) => (
            <li key={item.id} className="flex items-center gap-2 text-[12px]">
              <span className="font-digit w-[4.6rem] shrink-0 tabular-nums text-muted-foreground">{item.date.slice(5)}</span>
              <span className="min-w-0 flex-1 truncate text-foreground/80">
                {[
                  item.weightKg != null ? `${item.weightKg}kg` : null,
                  item.bodyFatPct != null ? `脂${item.bodyFatPct}%` : null,
                  item.muscleKg != null ? `肌${item.muscleKg}kg` : null,
                  item.heightCm != null ? `${item.heightCm}cm` : null,
                ].filter(Boolean).join(" · ") || "—"}
              </span>
              <button type="button" className="lib-icon-btn" aria-label={`编辑 ${item.date}`} onClick={() => openEdit(item)}>
                <EditIcon className="size-3.5" />
              </button>
              <button
                type="button"
                className="lib-icon-btn"
                aria-label={`删除 ${item.date}`}
                onClick={() => dispatch({ type: "delete-body-metric", id: item.id })}
              >
                <TrashIcon className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <BodyMetricFormDialog
        open={formOpen}
        metric={editing}
        defaultHeightCm={state.settings.heightCm || undefined}
        onClose={() => setFormOpen(false)}
        onSave={(input) => {
          dispatch({ type: "save-body-metric", input, today: formatLocalDate(new Date()) });
          setFormOpen(false);
        }}
      />

      <Dialog open={chartOpen} onOpenChange={setChartOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl">指标趋势</DialogTitle>
            <DialogDescription>按日期查看体重、体脂与肌肉量变化</DialogDescription>
          </DialogHeader>
          <BodyMetricsChart metrics={metrics} />
        </DialogContent>
      </Dialog>
    </section>
  );
}

function MetricStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="mine-stat">
      <p className="font-digit text-[1.15rem] font-semibold leading-none tabular-nums text-primary sm:text-[1.35rem]">{value}</p>
      <p className="mt-1.5 text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

function BodyMetricFormDialog({
  open,
  metric,
  defaultHeightCm,
  onClose,
  onSave,
}: {
  open: boolean;
  metric: BodyMetric | null;
  defaultHeightCm?: number;
  onClose: () => void;
  onSave: (input: BodyMetricInput) => void;
}) {
  const today = formatLocalDate(new Date());
  const [date, setDate] = useState(today);
  const [heightCm, setHeightCm] = useState<string>("");
  const [weightKg, setWeightKg] = useState<string>("");
  const [muscleKg, setMuscleKg] = useState<string>("");
  const [bodyFatPct, setBodyFatPct] = useState<string>("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setDate(metric?.date ?? today);
    setHeightCm(metric?.heightCm != null ? String(metric.heightCm) : defaultHeightCm ? String(defaultHeightCm) : "");
    setWeightKg(metric?.weightKg != null ? String(metric.weightKg) : "");
    setMuscleKg(metric?.muscleKg != null ? String(metric.muscleKg) : "");
    setBodyFatPct(metric?.bodyFatPct != null ? String(metric.bodyFatPct) : "");
    setNote(metric?.note ?? "");
    setErrors([]);
  }, [defaultHeightCm, metric, open, today]);

  function toNumber(raw: string): number | "" {
    if (!raw.trim()) return "";
    const value = Number(raw);
    return Number.isFinite(value) ? value : "";
  }

  function submit() {
    const input: BodyMetricInput = {
      id: metric?.id,
      date,
      heightCm: toNumber(heightCm),
      weightKg: toNumber(weightKg),
      muscleKg: toNumber(muscleKg),
      bodyFatPct: toNumber(bodyFatPct),
      note,
    };
    const nextErrors = validateBodyMetricInput(input, today);
    setErrors(nextErrors);
    if (nextErrors.length > 0) return;
    onSave(input);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{metric ? "修改体态记录" : "记一笔体态"}</DialogTitle>
          <DialogDescription>同一天再次保存会覆盖当天记录</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block text-sm">
            日期
            <Input className="mt-1" type="date" max={today} value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <NumInput label="体重 kg" value={weightKg} placeholder="例如 62.5" onChange={setWeightKg} />
            <NumInput label="体脂率 %" value={bodyFatPct} placeholder="例如 22" onChange={setBodyFatPct} />
            <NumInput label="肌肉量 kg" value={muscleKg} placeholder="例如 28" onChange={setMuscleKg} />
            <NumInput label="身高 cm" value={heightCm} placeholder="例如 170" onChange={setHeightCm} />
          </div>
          <label className="block text-sm">
            备注
            <Input className="mt-1" maxLength={80} value={note} placeholder="可选" onChange={(event) => setNote(event.target.value)} />
          </label>
          {errors.length > 0 ? (
            <ul className="space-y-1 rounded-xl bg-destructive/8 px-3 py-2 text-xs text-destructive">
              {errors.map((error) => <li key={error}>{error}</li>)}
            </ul>
          ) : null}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>取消</Button>
            <Button type="button" onClick={submit}>保存</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NumInput({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm">
      {label}
      <Input
        className="mt-1 font-digit"
        inputMode="decimal"
        value={value}
        placeholder={placeholder}
        onChange={(event) => {
          const next = event.target.value;
          if (next === "" || /^\d{0,3}(\.\d{0,1})?$/.test(next)) onChange(next);
        }}
      />
    </label>
  );
}
