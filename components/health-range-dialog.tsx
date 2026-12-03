"use client";

import { useEffect, useState } from "react";
import { EditIcon, TrashIcon } from "@/components/pictograms";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  HEALTH_RANGE_KINDS,
  HEALTH_RANGE_LABEL,
  MAX_CYCLE_COUNT,
  MAX_CYCLE_DAYS,
  MIN_CYCLE_DAYS,
  MAX_HEALTH_RANGES,
  formatHealthRange,
  healthRangeDayCount,
  validateHealthCycleBatch,
  type HealthCycleBatch,
  type HealthRange,
  type HealthRangeKind,
} from "@/lib/health-ranges";

interface HealthRangeDialogProps {
  open: boolean;
  kind: HealthRangeKind;
  defaultBatchDate: string;
  ranges: HealthRange[];
  draft: HealthRange;
  errors: string[];
  onOpenChange: (open: boolean) => void;
  onKindChange: (kind: HealthRangeKind) => void;
  onDraftChange: (draft: HealthRange) => void;
  onSave: () => void;
  onEdit: (range: HealthRange) => void;
  onDelete: (id: string) => void;
  onCreateCycles: (input: HealthCycleBatch) => { created: number; skipped: number };
}

export function HealthRangeDialog({
  open,
  kind,
  defaultBatchDate,
  ranges,
  draft,
  errors,
  onOpenChange,
  onKindChange,
  onDraftChange,
  onSave,
  onEdit,
  onDelete,
  onCreateCycles,
}: HealthRangeDialogProps) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [batchOpen, setBatchOpen] = useState(false);
  const [batch, setBatch] = useState<HealthCycleBatch>(() => ({
    kind,
    anchor: defaultBatchDate,
    cycleDays: 28,
    durationDays: 5,
    count: 6,
    note: "",
  }));
  const [batchErrors, setBatchErrors] = useState<string[]>([]);
  const [batchMessage, setBatchMessage] = useState("");

  useEffect(() => {
    if (!open) {
      setConfirmId(null);
      setBatchErrors([]);
      setBatchMessage("");
      return;
    }
    setBatch((current) => ({ ...current, kind, anchor: defaultBatchDate }));
  }, [open, kind, defaultBatchDate]);

  const counts: Record<HealthRangeKind, number> = { period: 0, acne: 0 };
  const indexById = new Map<string, number>();
  for (const range of [...ranges].sort((a, b) => a.start.localeCompare(b.start) || a.kind.localeCompare(b.kind))) {
    counts[range.kind] += 1;
    indexById.set(range.id, counts[range.kind]);
  }
  const allSorted = [...ranges].sort((a, b) => b.start.localeCompare(a.start) || a.kind.localeCompare(b.kind));

  function submitBatch() {
    const problems = validateHealthCycleBatch(batch);
    setBatchErrors(problems);
    if (problems.length > 0) {
      setBatchMessage("");
      return;
    }
    const result = onCreateCycles(batch);
    setBatchMessage(result.skipped > 0
      ? `已生成 ${result.created} 段，跳过 ${result.skipped} 段与已有周期或恢复日冲突的日期。`
      : `已生成 ${result.created} 段，均可单独修改。`);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" showCloseButton>
        <DialogHeader>
          <DialogTitle>身体记录</DialogTitle>
          <DialogDescription>
            每段周期独立保存，可逐段修改或删除；也可按固定间隔一次生成多段。
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="记录类型">
          {HEALTH_RANGE_KINDS.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={kind === item}
              onClick={() => onKindChange(item)}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs transition-colors ${kind === item ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground hover:bg-secondary/80"}`}
            >
              <span className={`cal-health-dot is-${item}`} />
              {HEALTH_RANGE_LABEL[item]}
            </button>
          ))}
        </div>

        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            onSave();
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs" htmlFor="health-start">开始日期
              <input
                id="health-start"
                type="date"
                value={draft.start}
                onChange={(event) => onDraftChange({ ...draft, start: event.target.value })}
                className="mt-1 h-9 w-full rounded-lg border bg-card px-2"
              />
            </label>
            <label className="text-xs" htmlFor="health-end">结束日期
              <input
                id="health-end"
                type="date"
                min={draft.start || undefined}
                value={draft.end}
                onChange={(event) => onDraftChange({ ...draft, end: event.target.value })}
                className="mt-1 h-9 w-full rounded-lg border bg-card px-2"
              />
            </label>
          </div>
          <label className="block text-xs" htmlFor="health-note">备注（可选）
            <Textarea
              id="health-note"
              maxLength={80}
              value={draft.note}
              onChange={(event) => onDraftChange({ ...draft, note: event.target.value })}
              className="mt-1"
              placeholder="比如：量少、状态好、护理方式"
            />
          </label>
          {errors.length > 0 ? (
            <ul role="alert" className="space-y-0.5 text-xs text-destructive">
              {errors.map((error) => <li key={error}>{error}</li>)}
            </ul>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" className="h-9">保存这一段</Button>
            <Button type="button" variant="outline" className="h-9" onClick={() => onOpenChange(false)}>取消</Button>
          </div>
        </form>

        <div className="rounded-xl bg-secondary/45 p-3">
          <button
            type="button"
            className="text-xs font-medium text-primary underline-offset-2 hover:underline"
            aria-expanded={batchOpen}
            onClick={() => { setBatchOpen((value) => !value); setBatchErrors([]); setBatchMessage(""); }}
          >
            {batchOpen ? "收起按周期批量添加" : "按周期批量添加多段"}
          </button>
          {batchOpen ? (
            <div className="mt-2 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs" htmlFor="batch-anchor">起始日期
                  <input
                    id="batch-anchor"
                    type="date"
                    value={batch.anchor}
                    onChange={(event) => setBatch({ ...batch, anchor: event.target.value })}
                    className="mt-1 h-9 w-full rounded-lg border bg-card px-2"
                  />
                </label>
                <label className="text-xs" htmlFor="batch-count">生成段数（≤{MAX_CYCLE_COUNT}）
                  <input
                    id="batch-count"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={MAX_CYCLE_COUNT}
                    value={batch.count}
                    onChange={(event) => setBatch({ ...batch, count: Number(event.target.value) })}
                    className="mt-1 h-9 w-full rounded-lg border bg-card px-2"
                  />
                </label>
                <label className="text-xs" htmlFor="batch-cycle">周期天数（{MIN_CYCLE_DAYS}–{MAX_CYCLE_DAYS}）
                  <input
                    id="batch-cycle"
                    type="number"
                    inputMode="numeric"
                    min={MIN_CYCLE_DAYS}
                    max={MAX_CYCLE_DAYS}
                    value={batch.cycleDays}
                    onChange={(event) => setBatch({ ...batch, cycleDays: Number(event.target.value) })}
                    className="mt-1 h-9 w-full rounded-lg border bg-card px-2"
                  />
                </label>
                <label className="text-xs" htmlFor="batch-duration">持续天数
                  <input
                    id="batch-duration"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={batch.durationDays}
                    onChange={(event) => setBatch({ ...batch, durationDays: Number(event.target.value) })}
                    className="mt-1 h-9 w-full rounded-lg border bg-card px-2"
                  />
                </label>
              </div>
              <label className="block text-xs" htmlFor="batch-note">每段备注（可选）
                <input
                  id="batch-note"
                  maxLength={80}
                  value={batch.note}
                  onChange={(event) => setBatch({ ...batch, note: event.target.value })}
                  className="mt-1 h-9 w-full rounded-lg border bg-card px-2"
                  placeholder="留空也可以"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" className="h-8" onClick={submitBatch}>生成 {batch.count} 段</Button>
                <span className="text-[11px] text-muted-foreground">冲突日期会被自动跳过</span>
              </div>
              {batchErrors.length > 0 ? (
                <ul role="alert" className="space-y-0.5 text-xs text-destructive">
                  {batchErrors.map((error) => <li key={error}>{error}</li>)}
                </ul>
              ) : null}
              {batchMessage ? <p role="status" className="text-xs text-primary">{batchMessage}</p> : null}
            </div>
          ) : null}
        </div>

        <div className="space-y-1.5 border-t border-foreground/8 pt-3">
          <p className="text-xs font-medium">
            全部周期（{ranges.length}/{MAX_HEALTH_RANGES}） · 姨妈 {counts.period} · 长痘 {counts.acne}
          </p>
          {allSorted.length === 0 ? (
            <p className="text-xs text-muted-foreground">还没有记录。保存一段，或用上面的批量生成。</p>
          ) : allSorted.map((range) => (
            <div key={range.id} className="cal-health-list-row flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-2.5 py-2">
              <span className={`cal-health-dot is-${range.kind}`} aria-hidden="true" />
              <div className="mr-auto min-w-0">
                <p className="text-xs font-medium tabular-nums">
                  <span className="font-normal text-muted-foreground">第 {indexById.get(range.id)} 段 · {HEALTH_RANGE_LABEL[range.kind]}　</span>
                  {formatHealthRange(range)}
                  <span className="ml-1.5 font-normal text-muted-foreground">{healthRangeDayCount(range)} 天</span>
                </p>
                {range.note ? <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{range.note}</p> : null}
              </div>
              {confirmId === range.id ? (
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-muted-foreground">确认删除？</span>
                  <button type="button" className="text-destructive underline" onClick={() => { onDelete(range.id); setConfirmId(null); }}>删除</button>
                  <button type="button" className="text-muted-foreground underline" onClick={() => setConfirmId(null)}>取消</button>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title={`编辑 ${formatHealthRange(range)}`}
                    aria-label={`编辑 ${formatHealthRange(range)}`}
                    className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    onClick={() => onEdit(range)}
                  ><EditIcon className="size-3.5" /></button>
                  <button
                    type="button"
                    title={`删除 ${formatHealthRange(range)}`}
                    aria-label={`删除 ${formatHealthRange(range)}`}
                    className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-destructive"
                    onClick={() => setConfirmId(range.id)}
                  ><TrashIcon className="size-3.5" /></button>
                </div>
              )}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
