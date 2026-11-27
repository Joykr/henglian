"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AddRecordIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, EditIcon, FlameIcon, MoonIcon, NavCalendarIcon, SaveIcon, TrashIcon } from "@/components/pictograms";
import { DEFAULT_SLEEP_TARGET, isOnTime, monthCheckinStats } from "@/lib/checkins";
import { summarizeMonth } from "@/lib/calendar";
import { DAY_LABEL, MODE_LABEL } from "@/lib/copy";
import { formatLocalDate, formatMonthTitle, parseLocalDate, shiftMonth } from "@/lib/dates";
import { createId, formatDuration } from "@/lib/format";
import { compliantWeekStreak, monthTotals, weekGoalProgress } from "@/lib/stats";
import { addHistoryExercise, addHistorySet, clockFromIso, localDateTime, removeHistoryExercise, removeHistorySet, validateCompletedEdit, withSessionClock } from "@/lib/session";
import { resolveMode } from "@/lib/mode";
import type { CompletedSession, DayType, Goal, Mode, SetRecord, Template } from "@/lib/types";
import { ExercisePicker } from "@/components/exercise-picker";
import { ModeIcon } from "@/components/marks";
import { useStore } from "@/components/store";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Textarea } from "@/components/ui/textarea";

export function CalendarView() {
  const params = useSearchParams();
  const { state, dispatch } = useStore();
  const today = formatLocalDate(new Date());
  const [cursor, setCursor] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState<string | null>(() => params.get("date") ?? formatLocalDate(new Date()));
  const [dayOpen, setDayOpen] = useState(() => Boolean(params.get("date")));
  const [editing, setEditing] = useState<CompletedSession | null>(null);
  const [creating, setCreating] = useState<CompletedSession | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const cells = useMemo(() => summarizeMonth(state.sessions, cursor.getFullYear(), cursor.getMonth()), [cursor, state.sessions]);
  const selectedSessions = state.sessions.filter((session) => session.date === selected).sort((a, b) => a.completedAt.localeCompare(b.completedAt));

  useEffect(() => {
    const date = params.get("date");
    if (!date) return;
    setSelected(date);
    setDayOpen(true);
    const parsed = parseLocalDate(date);
    setCursor(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
  }, [params]);

  function openDay(date: string) {
    setSelected(date);
    setDayOpen(true);
    setEditing(null);
    setCreating(null);
  }

  function closeDay() {
    setDayOpen(false);
  }

  const monthKey = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
  const monthSessions = state.sessions.filter((session) => session.date.startsWith(monthKey));
  const realCount = monthSessions.filter((session) => !session.isSample).length;
  const week = weekGoalProgress(state.sessions, new Date(), state.settings.frequency);
  const month = monthTotals(state.sessions, cursor.getFullYear(), cursor.getMonth());
  const streak = compliantWeekStreak(state.sessions, new Date(), state.settings.frequency);
  const checkinsByDate = new Map(state.checkins.map((item) => [item.date, item]));
  const selectedCheckin = selected ? checkinsByDate.get(selected) : undefined;
  const sleepStats = monthCheckinStats(state.checkins, cursor.getFullYear(), cursor.getMonth());

  function openCreate(date: string | null) {
    const target = date && date <= today ? date : today;
    setSelected(target);
    setCursor(new Date(parseLocalDate(target).getFullYear(), parseLocalDate(target).getMonth(), 1));
    setCreating(blankSession(target, state.settings.goal, resolveMode(state.settings, parseLocalDate(target)).mode, state.templates));
    setEditing(null);
    setErrors([]);
  }

  function toggleSleep(date: string | null) {
    const target = date && date <= today ? date : today;
    const existing = checkinsByDate.get(target);
    if (existing) {
      dispatch({ type: "delete-checkin", id: existing.id });
      return;
    }
    const sleepTarget = state.settings.sleepTarget ?? DEFAULT_SLEEP_TARGET;
    dispatch({
      type: "checkin-sleep",
      checkin: {
        id: createId("slp"),
        date: target,
        bedtime: sleepTarget,
        target: sleepTarget,
        note: "",
        createdAt: new Date().toISOString(),
      },
      today,
    });
    setSelected(target);
  }

  function changeMonth(delta: number) {
    const next = shiftMonth(cursor, delta);
    const key = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
    setCursor(next);
    setEditing(null);
    setCreating(null);
    setErrors([]);
    if (selected && !selected.startsWith(key)) {
      setSelected(null);
      setDayOpen(false);
    }
  }

  function moveSelection(delta: number) {
    const index = cells.findIndex((cell) => cell.date === (selected ?? today));
    const next = cells[Math.min(cells.length - 1, Math.max(0, (index < 0 ? 0 : index) + delta))];
    if (!next) return;
    openDay(next.date);
    if (!next.inMonth) setCursor(new Date(parseLocalDate(next.date).getFullYear(), parseLocalDate(next.date).getMonth(), 1));
    requestAnimationFrame(() => document.getElementById(`day-${next.date}`)?.focus());
  }

  const draft = creating ?? editing;
  const draftOpen = Boolean(draft);

  return (
    <div className="mx-auto flex min-w-0 max-w-6xl flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-2xl bg-card p-1 ring-1 ring-foreground/10">
            <Button type="button" variant="ghost" size="icon" className="size-9" aria-label="上个月" onClick={() => changeMonth(-1)}><ChevronLeftIcon /></Button>
            <h1 className="min-w-28 px-1 text-center text-lg font-medium tracking-wide">{formatMonthTitle(cursor)}</h1>
            <Button type="button" variant="ghost" size="icon" className="size-9" aria-label="下个月" onClick={() => changeMonth(1)}><ChevronRightIcon /></Button>
          </div>
          <Button type="button" variant="outline" className="h-9" aria-label="回到本月" onClick={() => { const now = new Date(); setCursor(new Date(now.getFullYear(), now.getMonth(), 1)); openDay(formatLocalDate(now)); }}>今天</Button>
          <Button type="button" className="h-9" data-testid="add-record" onClick={() => openCreate(selected)}><AddRecordIcon />新增记录</Button>
        </div>
        <div data-testid="month-stats" className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/80 px-2.5 py-1.5" title="本周完成"><NavCalendarIcon className="size-3.5" /><strong className="font-medium text-foreground">{week.done}/{week.goal}</strong>本周</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/80 px-2.5 py-1.5" title="本月训练次数与时长"><AddRecordIcon className="size-3.5" /><strong className="font-medium text-foreground">{month.count}</strong>次 · {formatDuration(month.elapsedMs)}</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/80 px-2.5 py-1.5" title="连续达标周数"><FlameIcon className="size-3.5" />连续 <strong className="font-medium text-foreground">{streak}</strong> 周</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/80 px-2.5 py-1.5" title="本月早睡打卡"><MoonIcon className="size-3.5" />早睡 <strong className="font-medium text-foreground">{sleepStats.onTime}/{sleepStats.count}</strong></span>
          {monthSessions.length !== realCount ? <span className="rounded-full bg-secondary/80 px-2.5 py-1.5">示例 {monthSessions.length - realCount}</span> : null}
        </div>
      </header>

      <section className="soft-card flex flex-col gap-3 p-3 sm:p-4" aria-label="月历网格">
        <div className="grid grid-cols-7 gap-1.5 text-center text-xs text-muted-foreground sm:gap-2">
          {["一", "二", "三", "四", "五", "六", "日"].map((day) => (
            <div key={day} className="py-1 font-medium tracking-wide">周{day}</div>
          ))}
        </div>
        <div
          data-testid="month-grid"
          className="grid grid-cols-7 grid-rows-6 gap-1.5 sm:gap-2"
          onKeyDown={(event) => {
            const delta = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" ? -7 : event.key === "ArrowDown" ? 7 : 0;
            if (!delta) return;
            event.preventDefault();
            moveSelection(delta);
          }}
        >
          {cells.map((cell) => {
            const count = cell.sessions.length;
            const minutes = cell.elapsedMs / 60000;
            const heat = count === 0 ? 0 : minutes < 20 ? 1 : minutes < 40 ? 2 : minutes < 60 ? 3 : 4;
            const first = cell.sessions[0];
            const isSelected = selected === cell.date && dayOpen;
            const isToday = cell.date === today;
            return (
              <button
                key={cell.date}
                id={`day-${cell.date}`}
                type="button"
                data-testid={`day-${cell.date}`}
                aria-pressed={isSelected}
                aria-label={`${cell.date} ${count ? `${count} 次 ${formatDuration(cell.elapsedMs)}` : "无训练"}`}
                onClick={() => openDay(cell.date)}
                className={[
                  "flex min-h-[4.25rem] flex-col gap-0.5 overflow-hidden rounded-xl p-1.5 text-left outline-none transition-[background-color,box-shadow,color] duration-150 sm:min-h-[5rem] sm:p-2",
                  "ring-1 ring-inset focus-visible:ring-2 focus-visible:ring-primary",
                  heat ? `heat-${heat}` : cell.inMonth ? "bg-background/70" : "bg-transparent text-muted-foreground",
                  !cell.inMonth ? "opacity-40" : "",
                  isSelected ? "ring-2 ring-primary shadow-[inset_0_0_0_1px_var(--primary)]" : "ring-foreground/10 hover:ring-primary/35",
                  isToday && !isSelected ? "ring-primary/50" : "",
                ].join(" ")}
              >
                <span className="flex items-center justify-between gap-1">
                  <span className={`text-xs font-medium tabular-nums ${isToday ? "text-primary" : ""}`}>{Number(cell.date.slice(-2))}</span>
                  {checkinsByDate.has(cell.date) ? (
                    <span
                      role="img"
                      aria-label={isOnTime(checkinsByDate.get(cell.date)!) ? "早睡达标" : "早睡未达标"}
                      title={isOnTime(checkinsByDate.get(cell.date)!) ? "早睡达标" : "早睡未达标"}
                      className={isOnTime(checkinsByDate.get(cell.date)!) ? "text-primary" : "text-muted-foreground/50"}
                    >
                      <MoonIcon className="size-3" />
                    </span>
                  ) : null}
                </span>
                {first ? <span className="flex items-center gap-0.5 truncate text-[11px] leading-4">{[...new Set(cell.sessions.map((session) => session.mode))].map((mode) => <ModeIcon key={mode} mode={mode} className="size-3" />)}{DAY_LABEL[first.dayType]}</span> : null}
                {cell.elapsedMs > 0 ? <span className="truncate text-[11px] leading-4 tabular-nums">{formatDuration(cell.elapsedMs)}</span> : null}
                {count > 1 ? <span className="text-[11px] font-medium">{count} 次</span> : null}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-[11px] text-muted-foreground" aria-label="时长图例">
          <span className="inline-flex items-center gap-1"><span className="heat-1 inline-block size-3 rounded-sm ring-1 ring-foreground/10" />短</span>
          <span className="inline-flex items-center gap-1"><span className="heat-2 inline-block size-3 rounded-sm ring-1 ring-foreground/10" />中</span>
          <span className="inline-flex items-center gap-1"><span className="heat-3 inline-block size-3 rounded-sm ring-1 ring-foreground/10" />较长</span>
          <span className="inline-flex items-center gap-1"><span className="heat-4 inline-block size-3 rounded-sm ring-1 ring-foreground/10" />长</span>
          <span className="inline-flex items-center gap-1"><MoonIcon className="size-3 text-primary" />早睡达标</span>
        </div>
      </section>

      <Drawer open={dayOpen && Boolean(selected)} onOpenChange={(open) => { if (!open) closeDay(); }}>
        <DrawerContent data-testid="day-panel" className="gap-0">
          <DrawerHeader className="border-b border-foreground/6">
            <div className="flex flex-wrap items-center gap-2 pr-2">
              <div className="mr-auto min-w-0">
                <DrawerTitle className="tabular-nums">{selected}</DrawerTitle>
                <DrawerDescription>
                  {selectedSessions.length > 0 ? `${selectedSessions.length} 条训练记录` : "暂无训练记录"}
                  {selectedCheckin ? " · 已早睡打卡" : ""}
                </DrawerDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                className="h-9"
                data-testid="add-day-record"
                disabled={!selected || selected > today}
                title={selected && selected > today ? "不能给未来的日期补记" : "给这一天补一条训练记录"}
                onClick={() => openCreate(selected)}
              ><AddRecordIcon />记一笔</Button>
              <Button
                type="button"
                variant={selectedCheckin ? "secondary" : "outline"}
                className="h-9"
                data-testid="add-day-sleep"
                aria-pressed={Boolean(selectedCheckin)}
                disabled={!selected || selected > today}
                title={selected && selected > today ? "不能给未来的日期打卡" : selectedCheckin ? "取消这一天的早睡打卡" : "一键打卡这一天的早睡"}
                onClick={() => toggleSleep(selected)}
              >{selectedCheckin ? <><CheckIcon />已打卡</> : <><MoonIcon />记早睡</>}</Button>
            </div>
          </DrawerHeader>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4">
            {selectedCheckin ? (
              <div data-testid="day-sleep" className="flex flex-wrap items-center gap-2 rounded-xl bg-secondary/70 px-3 py-2.5 text-sm">
                <MoonIcon className="size-4 text-primary" />
                <span className="inline-flex items-center gap-1 font-medium">
                  {isOnTime(selectedCheckin) ? <><CheckIcon className="size-4 text-primary" />早睡已打卡</> : "早睡未达标"}
                </span>
              </div>
            ) : null}
            {selected && selectedSessions.length === 0 ? <p className="text-sm text-muted-foreground">这一天还没有训练记录，可以点「记一笔」补记。</p> : null}
            {selectedSessions.map((session) => (
              <article key={session.id} className="rounded-xl bg-background/80 p-3 ring-1 ring-foreground/8">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-medium">{session.name}</h3>
                  <span className="text-xs text-muted-foreground">{session.isSample ? "示例" : "已保存"}</span>
                </div>
                <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground"><ModeIcon mode={session.mode} className="size-3.5" />{MODE_LABEL[session.mode]} · {formatDuration(session.elapsedMs)}</p>
                <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                  {session.exercises.map((exercise) => (
                    <li key={exercise.instanceId}>{exercise.name} · {exercise.sets.filter((set) => set.done).length}/{exercise.sets.length} 组</li>
                  ))}
                </ul>
                {session.notes ? <p className="mt-2 text-xs">备注：{session.notes}</p> : null}
                <div className="mt-3 flex gap-2">
                  <Button type="button" variant="outline" className="h-8" title="修改这条记录" aria-label={`修改${session.name}记录`} onClick={() => { setCreating(null); setEditing(structuredClone(session)); setErrors([]); }}><EditIcon />修改</Button>
                  <Button type="button" variant="destructive" className="h-8" title="删除这条记录" onClick={() => setDeleteId(session.id)}><TrashIcon />删除</Button>
                </div>
              </article>
            ))}
          </div>
        </DrawerContent>
      </Drawer>

      <Dialog open={draftOpen} onOpenChange={(open) => { if (!open) { setCreating(null); setEditing(null); setErrors([]); } }}>
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg" showCloseButton>
          <DialogHeader>
            <DialogTitle>{creating ? "补记训练" : "修改记录"}</DialogTitle>
            <DialogDescription>{creating ? "给选中的日期补一条训练记录，不会影响进行中的训练。" : "改完后会写回云端，同一天的其他记录不受影响。"}</DialogDescription>
          </DialogHeader>
          {draft ? (
            <EditForm
              session={draft}
              today={today}
              errors={errors}
              isNew={Boolean(creating)}
              onChange={(next) => { if (creating) setCreating(next); else setEditing(next); }}
              onCancel={() => { setCreating(null); setEditing(null); setErrors([]); }}
              onSave={() => {
                const nextErrors = validateCompletedEdit(draft, today);
                setErrors(nextErrors);
                if (nextErrors.length > 0) return;
                if (creating) {
                  dispatch({ type: "add-completed", session: draft, today });
                } else {
                  dispatch({ type: "replace-session", session: draft, today });
                }
                setSelected(draft.date);
                setCursor(new Date(parseLocalDate(draft.date).getFullYear(), parseLocalDate(draft.date).getMonth(), 1));
                setCreating(null);
                setEditing(null);
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteId)} onOpenChange={(open) => { if (!open) setDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除这条训练记录？</AlertDialogTitle>
            <AlertDialogDescription>只删除这一条。同一天的其他记录会留下。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { if (deleteId) dispatch({ type: "delete-session", id: deleteId }); setDeleteId(null); setEditing(null); }}>确认删除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function EditForm({ session, today, errors, isNew = false, onChange, onCancel, onSave }: { session: CompletedSession; today: string; errors: string[]; isNew?: boolean; onChange: (session: CompletedSession) => void; onCancel: () => void; onSave: () => void }) {
  const [addError, setAddError] = useState("");
  const minutes = Math.max(0, Math.round(session.elapsedMs / 60000));
  return (
    <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
      {isNew ? (
        <>
          <label className="block text-xs" htmlFor="new-name">名称
            <input id="new-name" maxLength={30} value={session.name} onChange={(event) => onChange({ ...session, name: event.target.value })} className="mt-1 h-8 w-full rounded-lg border bg-card px-2" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs" htmlFor="new-mode">环境
              <select id="new-mode" value={session.mode} onChange={(event) => {
                const mode = event.target.value as Mode;
                const keep = session.exercises.filter((exercise) => mode === "travel" ? exercise.equipment !== "dumbbell" : true);
                onChange({ ...session, mode, exercises: keep });
              }} className="mt-1 h-8 w-full rounded-lg border bg-card px-1">
                <option value="home">居家哑铃</option>
                <option value="travel">出差徒手</option>
              </select>
            </label>
            <label className="text-xs" htmlFor="new-daytype">类型
              <select id="new-daytype" value={session.dayType} onChange={(event) => onChange({ ...session, dayType: event.target.value as DayType })} className="mt-1 h-8 w-full rounded-lg border bg-card px-1">
                <option value="push">推</option>
                <option value="pull">拉</option>
                <option value="legs">腿</option>
                <option value="core">核心</option>
                <option value="recovery">恢复</option>
                <option value="custom">自定义</option>
              </select>
            </label>
          </div>
        </>
      ) : null}
      <label className="block text-xs" htmlFor="edit-date">日期
        <input id="edit-date" type="date" max={today} value={session.date} onChange={(event) => onChange(withSessionClock({ ...session, date: event.target.value }, "end", clockFromIso(session.completedAt)))} className="mt-1 h-8 w-full rounded-lg border bg-card px-2" />
      </label>
      <div className="grid grid-cols-3 gap-2">
        <label className="text-xs" htmlFor="edit-start">开始
          <input id="edit-start" type="time" value={clockFromIso(session.startedAt)} onChange={(event) => onChange(withSessionClock(session, "start", event.target.value))} className="mt-1 h-8 w-full rounded-lg border bg-card px-1" />
        </label>
        <label className="text-xs" htmlFor="edit-end">结束
          <input id="edit-end" type="time" value={clockFromIso(session.completedAt)} onChange={(event) => onChange(withSessionClock(session, "end", event.target.value))} className="mt-1 h-8 w-full rounded-lg border bg-card px-1" />
        </label>
        <label className="text-xs" htmlFor="edit-minutes">分钟
          <input id="edit-minutes" inputMode="numeric" value={minutes} onChange={(event) => { if (/^\d{0,3}$/.test(event.target.value)) onChange(withSessionClock(session, "minutes", event.target.value || "0")); }} className="mt-1 h-8 w-full rounded-lg border bg-card px-2" />
        </label>
      </div>
      <label className="block text-xs" htmlFor="edit-notes">备注
        <Textarea id="edit-notes" maxLength={200} value={session.notes} onChange={(event) => onChange({ ...session, notes: event.target.value })} className="mt-1" />
      </label>
      {session.exercises.map((exercise, exerciseIndex) => (
        <fieldset key={exercise.instanceId} className="space-y-1 rounded-lg p-2 ring-1 ring-foreground/10">
          <legend className="flex w-full items-center justify-between gap-2 px-1 text-xs font-medium">
            {exercise.name}
            <button type="button" className="underline" onClick={() => onChange(removeHistoryExercise(session, exercise.instanceId))}>移除动作</button>
          </legend>
          {exercise.sets.map((set, setIndex) => (
            <div key={set.id} className="grid grid-cols-4 items-end gap-1">
              <label className="text-[11px]">完成
                <input className="mt-1 block" type="checkbox" checked={set.done} aria-label={`${exercise.name} 第 ${setIndex + 1} 组完成`} onChange={(event) => onChange(updateSet(session, exerciseIndex, setIndex, { done: event.target.checked }))} />
              </label>
              {exercise.timed ? (
                <label className="text-[11px]">秒
                  <input className="mt-1 h-7 w-full rounded border px-1" inputMode="numeric" value={set.actualSec ?? ""} onChange={(event) => { const next = numberOrUndefined(event.target.value); if (next !== null) onChange(updateSet(session, exerciseIndex, setIndex, { actualSec: next })); }} />
                </label>
              ) : (
                <label className="text-[11px]">次
                  <input className="mt-1 h-7 w-full rounded border px-1" inputMode="numeric" value={set.actualReps ?? ""} onChange={(event) => { const next = numberOrUndefined(event.target.value); if (next !== null) onChange(updateSet(session, exerciseIndex, setIndex, { actualReps: next })); }} />
                </label>
              )}
              {exercise.equipment === "dumbbell" ? (
                <label className="text-[11px]">公斤
                  <input className="mt-1 h-7 w-full rounded border px-1" inputMode="decimal" value={set.weightKg ?? ""} onChange={(event) => { const raw = event.target.value.trim(); if (raw !== "" && !/^\d+(\.\d{1,2})?$/.test(raw)) return; onChange(updateSet(session, exerciseIndex, setIndex, { weightKg: raw === "" ? undefined : Number(raw) })); }} />
                </label>
              ) : <span />}
              <button type="button" className="h-7 text-[11px] underline" onClick={() => onChange(removeHistorySet(session, exercise.instanceId, set.id))}>删组</button>
            </div>
          ))}
          <button type="button" className="text-[11px] underline" onClick={() => onChange(addHistorySet(session, exercise.instanceId, createId("set")))}>加一组</button>
        </fieldset>
      ))}
      <ExercisePicker
        testId="history-picker"
        modeLimit={session.mode === "travel" ? "travel" : "any"}
        addedIds={session.exercises.map((exercise) => exercise.exerciseId)}
        onAdd={(exercise) => {
          const result = addHistoryExercise(session, exercise.id, createId("ex"));
          if (result.error) setAddError(result.error);
          else { setAddError(""); onChange(result.session); }
        }}
      />
      {addError ? <p role="alert" className="text-xs text-destructive">{addError}</p> : null}
      {errors.length > 0 ? <ul role="alert" className="text-xs text-destructive">{errors.map((error) => <li key={error}>{error}</li>)}</ul> : null}
      <div className="flex gap-2">
        <Button type="submit" className="h-8"><SaveIcon />{isNew ? "保存记录" : "保存修改"}</Button>
        <Button type="button" variant="outline" className="h-8" onClick={onCancel}>取消</Button>
      </div>
    </form>
  );
}

function blankSession(date: string, goal: Goal, mode: Mode, templates: Template[]): CompletedSession {
  const started = localDateTime(date, "09:00");
  const ended = localDateTime(date, "09:30");
  const startedAt = started?.toISOString() ?? new Date().toISOString();
  const base: CompletedSession = {
    id: createId("sess"),
    startedAt,
    completedAt: ended?.toISOString() ?? startedAt,
    elapsedMs: 30 * 60_000,
    date,
    mode,
    goal,
    dayType: "custom",
    name: "补记训练",
    notes: "",
    exercises: [],
    isSample: false,
  };
  const preferredTemplate = templates.find((template) => template.mode === mode || template.mode === "any");
  const exerciseId = preferredTemplate?.exercises[0]?.exerciseId ?? (mode === "home" ? "db-goblet" : "bw-squat");
  const { session } = addHistoryExercise(base, exerciseId, createId("ex"));
  return {
    ...session,
    exercises: session.exercises.map((exercise) => ({ ...exercise, sets: exercise.sets.map((set) => ({ ...set, done: true })) })),
  };
}

function numberOrUndefined(raw: string): number | undefined | null {
  const trimmed = raw.trim();
  if (trimmed === "") return undefined;
  if (!/^\d+$/.test(trimmed)) return null;
  return Number(trimmed);
}

function updateSet(session: CompletedSession, exerciseIndex: number, setIndex: number, patch: Partial<SetRecord>): CompletedSession {
  return {
    ...session,
    exercises: session.exercises.map((exercise, index) => index === exerciseIndex ? {
      ...exercise,
      sets: exercise.sets.map((set, inner) => inner === setIndex ? { ...set, ...patch } : set),
    } : exercise),
  };
}
