"use client";

import { AssistantMascot } from "@/components/assistant-mascot";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AddRecordIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, MoonIcon, SaveIcon, TrashIcon } from "@/components/pictograms";
import { DEFAULT_SLEEP_TARGET, isOnTime } from "@/lib/checkins";
import { summarizeMonth } from "@/lib/calendar";
import { DAY_LABEL } from "@/lib/copy";
import { formatLocalDate, parseLocalDate, shiftMonth } from "@/lib/dates";
import { HEALTH_RANGE_LABEL, MAX_HEALTH_RANGES, generateHealthCycles, healthRangeOnDate, healthRangesOnDate, recoveryDatesOf, validateHealthRange, type HealthCycleBatch, type HealthRange, type HealthRangeKind } from "@/lib/health-ranges";
import { estimateCompletedSessionKcal, formatKcal } from "@/lib/calories";
import { createId, formatDuration } from "@/lib/format";
import { FOCUS_LABEL, FOCUS_ORDER, type SessionFocus } from "@/lib/programs";
import { durationHeat, focusIconsForSessions, focusShortLabel, focusesFromSession } from "@/lib/session-display";
import { addHistoryExercise, addHistorySet, clockFromIso, localDateTime, removeHistoryExercise, removeHistorySet, validateCompletedEdit } from "@/lib/session";
import { resolveMode } from "@/lib/mode";
import type { CompletedSession, DayType, Goal, Mode, SetRecord } from "@/lib/types";
import { DayStateSwitch } from "@/components/day-state-switch";
import { ExercisePicker } from "@/components/exercise-picker";
import { HealthRangeDialog } from "@/components/health-range-dialog";
import { DesignIcon, ModeIcon, UnloggedIcon } from "@/components/marks";
import { SessionPhotoEditor } from "@/components/session-photos";
import { useStore } from "@/components/store";
import { Button } from "@/components/ui/button";
import { removeSessionPhotos } from "@/lib/session-photos";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

export function CalendarView() {
  const params = useSearchParams();
  const { state, ready, dispatch } = useStore();
  const today = formatLocalDate(new Date());
  const [cursor, setCursor] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState<string | null>(() => params.get("date") ?? formatLocalDate(new Date()));
  const [dayOpen, setDayOpen] = useState(false);
  const [editing, setEditing] = useState<CompletedSession | null>(null);
  const [creating, setCreating] = useState<CompletedSession | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [startOpen, setStartOpen] = useState(false);
  const [startDraft, setStartDraft] = useState("");
  const [healthOpen, setHealthOpen] = useState(false);
  const [healthKind, setHealthKind] = useState<HealthRangeKind>("period");
  const [healthDraft, setHealthDraft] = useState<HealthRange>(() => blankHealthRange(formatLocalDate(new Date()), "period"));
  const [healthErrors, setHealthErrors] = useState<string[]>([]);
  const [monthSlideDir, setMonthSlideDir] = useState<"next" | "prev" | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const handledParamDate = useRef<string | null>(null);
  const pointerStartRef = useRef<{ id: number; x: number; y: number; dragging: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const wheelLockRef = useRef(0);
  const recoveryDates = useMemo(() => recoveryDatesOf(state.sessions), [state.sessions]);
  const cells = useMemo(() => summarizeMonth(state.sessions, cursor.getFullYear(), cursor.getMonth()), [cursor, state.sessions]);
  const selectedSessions = useMemo(
    () => state.sessions.filter((session) => session.date === selected).sort((a, b) => a.completedAt.localeCompare(b.completedAt)),
    [selected, state.sessions],
  );
  const trainingStartedOn = state.settings.trainingStartedOn || "";
  const trainingDayCount = useMemo(() => {
    if (!trainingStartedOn || trainingStartedOn > today) return 0;
    const ms = parseLocalDate(today).getTime() - parseLocalDate(trainingStartedOn).getTime();
    return Math.floor(ms / 86_400_000) + 1;
  }, [trainingStartedOn, today]);

  useEffect(() => {
    const date = params.get("date");
    if (!date) {
      handledParamDate.current = null;
      return;
    }
    if (!ready || handledParamDate.current === date) return;
    handledParamDate.current = date;
    const daySessions = state.sessions
      .filter((session) => session.date === date)
      .sort((a, b) => a.completedAt.localeCompare(b.completedAt));
    setSelected(date);
    setDayOpen(true);
    setErrors([]);
    setConfirmDelete(false);
    if (daySessions.length > 0) {
      setEditing(structuredClone(daySessions[0]));
      setCreating(null);
    } else if (date <= today) {
      setCreating(blankSession(date, state.settings.goal, resolveMode(state.settings, parseLocalDate(date)).mode));
      setEditing(null);
    } else {
      setCreating(null);
      setEditing(null);
    }
    const parsed = parseLocalDate(date);
    setCursor(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
  }, [params, ready, state.sessions, state.settings, today]);

  function openDay(date: string) {
    discardUnsavedPhotos(creating, editing, state.sessions);
    const daySessions = state.sessions
      .filter((session) => session.date === date)
      .sort((a, b) => a.completedAt.localeCompare(b.completedAt));
    setSelected(date);
    setDayOpen(true);
    setErrors([]);
    setConfirmDelete(false);
    if (daySessions.length > 0) {
      setEditing(structuredClone(daySessions[0]));
      setCreating(null);
    } else if (date <= today) {
      setCreating(blankSession(date, state.settings.goal, resolveMode(state.settings, parseLocalDate(date)).mode));
      setEditing(null);
    } else {
      setCreating(null);
      setEditing(null);
    }
  }

  function closeDay() {
    discardUnsavedPhotos(creating, editing, state.sessions);
    setDayOpen(false);
    setEditing(null);
    setCreating(null);
    setErrors([]);
    setConfirmDelete(false);
  }

  const checkinsByDate = new Map(state.checkins.map((item) => [item.date, item]));
  const selectedCheckin = selected ? checkinsByDate.get(selected) : undefined;
  const selectedHealthMarks = selected ? healthRangesOnDate(selected, state.healthRanges) : [];

  function switchToSession(session: CompletedSession) {
    if (editing?.id === session.id && !creating) return;
    discardUnsavedPhotos(creating, editing, state.sessions);
    setCreating(null);
    setEditing(structuredClone(session));
    setErrors([]);
    setConfirmDelete(false);
  }

  function startNewOnSelected() {
    if (!selected || selected > today) return;
    discardUnsavedPhotos(creating, editing, state.sessions);
    setCreating(blankSession(selected, state.settings.goal, resolveMode(state.settings, parseLocalDate(selected)).mode));
    setEditing(null);
    setErrors([]);
    setConfirmDelete(false);
  }

  function deleteCurrentSession() {
    if (!editing) return;
    const id = editing.id;
    const target = state.sessions.find((session) => session.id === id);
    const paths = target?.photos?.map((photo) => photo.path) ?? [];
    const remaining = selectedSessions.filter((session) => session.id !== id);
    dispatch({ type: "delete-session", id });
    if (paths.length > 0) void removeSessionPhotos(paths);
    setConfirmDelete(false);
    setErrors([]);
    if (remaining.length > 0) {
      setEditing(structuredClone(remaining[0]));
      setCreating(null);
    } else {
      setEditing(null);
      setCreating(null);
      setDayOpen(false);
    }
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

  function openHealth(kind: HealthRangeKind = "period", date?: string | null, range?: HealthRange) {
    setHealthKind(kind);
    setHealthDraft(range ? { ...range } : blankHealthRange(date ?? selected ?? today, kind));
    setHealthErrors([]);
    setHealthOpen(true);
  }

  function changeHealthKind(kind: HealthRangeKind) {
    setHealthKind(kind);
    setHealthDraft((current) => ({ ...current, kind }));
    setHealthErrors([]);
  }

  function saveHealth() {
    const next: HealthRange = { ...healthDraft, kind: healthKind, note: healthDraft.note.trim() };
    const nextErrors = validateHealthRange(next, state.healthRanges.filter((item) => item.id !== next.id), recoveryDates);
    setHealthErrors(nextErrors);
    if (nextErrors.length > 0) return;
    dispatch({ type: "save-health-range", range: next });
    setHealthOpen(false);
    setSelected(next.start);
  }

  function deleteHealth(id: string) {
    dispatch({ type: "delete-health-range", id });
    if (healthDraft.id === id) {
      setHealthDraft(blankHealthRange(selected ?? today, healthKind));
      setHealthErrors([]);
    }
  }

  function createHealthCycles(input: HealthCycleBatch) {
    const result = generateHealthCycles(input, state.healthRanges, recoveryDates);
    const capacity = Math.max(0, MAX_HEALTH_RANGES - state.healthRanges.length);
    const accepted = result.ranges.slice(0, capacity);
    if (accepted.length > 0) dispatch({ type: "add-health-ranges", ranges: accepted });
    return { created: accepted.length, skipped: result.skipped + (result.ranges.length - accepted.length) };
  }

  function changeMonth(delta: number) {
    const next = shiftMonth(cursor, delta);
    const key = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
    setMonthSlideDir(delta > 0 ? "next" : "prev");
    setCursor(next);
    setErrors([]);
    setConfirmDelete(false);
    if (selected && !selected.startsWith(key)) {
      discardUnsavedPhotos(creating, editing, state.sessions);
      setEditing(null);
      setCreating(null);
      setSelected(null);
      setDayOpen(false);
    }
  }

  function resetPointerSwipe() {
    pointerStartRef.current = null;
    setDragOffset(0);
  }

  function handleGridPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (dayOpen || startOpen || healthOpen) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointerStartRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
    setDragOffset(0);
  }

  function handleGridPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const start = pointerStartRef.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.dragging && Math.abs(dx) >= 12 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      start.dragging = true;
    }
    if (start.dragging) {
      setDragOffset(Math.max(-42, Math.min(42, dx * 0.45)));
    }
  }

  function handleGridPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const start = pointerStartRef.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const isSwipe = Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.25;
    resetPointerSwipe();
    if (!isSwipe) return;
    suppressClickRef.current = true;
    window.setTimeout(() => { suppressClickRef.current = false; }, 0);
    changeMonth(dx < 0 ? 1 : -1);
  }

  function handleGridWheel(event: React.WheelEvent<HTMLDivElement>) {
    if (dayOpen || startOpen || healthOpen) return;
    if (Math.abs(event.deltaX) < 30 || Math.abs(event.deltaX) <= Math.abs(event.deltaY) * 1.3) return;
    const now = Date.now();
    if (now - wheelLockRef.current < 450) return;
    wheelLockRef.current = now;
    changeMonth(event.deltaX > 0 ? 1 : -1);
  }

  function moveSelection(delta: number) {
    const index = cells.findIndex((cell) => cell.date === (selected ?? today));
    const next = cells[Math.min(cells.length - 1, Math.max(0, (index < 0 ? 0 : index) + delta))];
    if (!next) return;
    setSelected(next.date);
    if (!next.inMonth) setCursor(new Date(parseLocalDate(next.date).getFullYear(), parseLocalDate(next.date).getMonth(), 1));
    requestAnimationFrame(() => document.getElementById(`day-${next.date}`)?.focus());
  }

  const draft = creating ?? editing;
  const viewingOtherMonth = cursor.getFullYear() !== new Date().getFullYear() || cursor.getMonth() !== new Date().getMonth();

  return (
    <div className="mx-auto flex h-[calc(100dvh-12.25rem)] max-h-[calc(100dvh-12.25rem)] min-h-[43rem] w-full max-w-5xl flex-col gap-2.5 lg:h-[calc(100dvh-7.75rem)] lg:max-h-[calc(100dvh-7.75rem)]">
      <header className="cal-toolbar shrink-0">
        <nav className="cal-month-nav" aria-label="切换月份">
          <button type="button" className="cal-nav-btn" aria-label="上个月" onClick={() => changeMonth(-1)}>
            <ChevronLeftIcon className="size-3.5" />
          </button>
          <h1 className="cal-month-title">
            <span className="cal-month-year">{cursor.getFullYear()}</span>
            <span className="cal-month-name">{cursor.getMonth() + 1}月</span>
          </h1>
          <button type="button" className="cal-nav-btn" aria-label="下个月" onClick={() => changeMonth(1)}>
            <ChevronRightIcon className="size-3.5" />
          </button>
        </nav>

        {viewingOtherMonth ? (
          <button
            type="button"
            className="cal-today-chip shrink-0"
            aria-label="回到今天"
            onClick={() => {
              const stamp = new Date();
              const currentStamp = new Date(stamp.getFullYear(), stamp.getMonth(), 1);
              setMonthSlideDir(currentStamp.getTime() > cursor.getTime() ? "next" : "prev");
              setCursor(currentStamp);
              setSelected(formatLocalDate(stamp));
            }}
          >
            回到今天
          </button>
        ) : null}

        <button
          type="button"
          className="cal-today-chip cal-health-btn shrink-0"
          data-testid="open-health-ranges"
          title="记录姨妈期或长痘修养的起止日期"
          onClick={() => openHealth()}
        >
          <span className="inline-flex items-center gap-0.5" aria-hidden="true">
            <span className="cal-health-dot is-period" />
            <span className="cal-health-dot is-acne" />
          </span>
          身体记录
        </button>

        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1.5">
          {trainingStartedOn ? (
            <button
              type="button"
              className="cal-start"
              title={`训练起点 ${trainingStartedOn}，点击修改`}
              onClick={() => { setStartDraft(trainingStartedOn); setStartOpen(true); }}
            >
              <span className="cal-start-label">已练</span>
              <span className="cal-start-date">
                {trainingDayCount}
                <span className="cal-start-unit">天</span>
              </span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="set-training-start"
              className="cal-start is-empty"
              onClick={() => { setStartDraft(`${new Date().getFullYear()}-06-01`); setStartOpen(true); }}
            >
              <span className="cal-start-label">设置训练起点</span>
            </button>
          )}
        </div>
      </header>

      <section className="cal-month-stage soft-card flex min-h-0 flex-1 flex-col gap-2 p-2.5 sm:gap-2.5 sm:p-3.5" aria-label="月历网格">
        <div className="grid shrink-0 grid-cols-7 gap-1.5 text-center sm:gap-2" aria-hidden="true">
          {["一", "二", "三", "四", "五", "六", "日"].map((day) => (
            <div key={day} className="cal-weekday py-0.5">周{day}</div>
          ))}
        </div>
        <div
          className="min-h-0 flex-1 overflow-x-hidden touch-pan-y select-none"
          onPointerDown={handleGridPointerDown}
          onPointerMove={handleGridPointerMove}
          onPointerUp={handleGridPointerUp}
          onPointerCancel={resetPointerSwipe}
          onPointerLeave={resetPointerSwipe}
          onWheel={handleGridWheel}
          onClickCapture={(event) => {
            if (!suppressClickRef.current) return;
            event.preventDefault();
            event.stopPropagation();
            suppressClickRef.current = false;
          }}
        >
        <div
          key={`${cursor.getFullYear()}-${cursor.getMonth()}`}
          data-testid="month-grid"
          style={{
            transform: dragOffset ? `translateX(${dragOffset}px)` : undefined,
            transition: dragOffset ? "none" : "transform 180ms ease-out",
          }}
          className={[
            "grid h-full min-h-0 grid-cols-7 grid-rows-6 gap-1.5 sm:gap-2 motion-reduce:animate-none",
            monthSlideDir === "next" ? "animate-in fade-in-0 slide-in-from-right-4 duration-200 ease-out" : "",
            monthSlideDir === "prev" ? "animate-in fade-in-0 slide-in-from-left-4 duration-200 ease-out" : "",
          ].join(" ")}
          onKeyDown={(event) => {
            const delta = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" ? -7 : event.key === "ArrowDown" ? 7 : 0;
            if (!delta) return;
            event.preventDefault();
            moveSelection(delta);
          }}
        >
          {cells.map((cell) => {
            const count = cell.sessions.length;
            const trainingSessions = cell.sessions.filter((session) => session.dayType !== "recovery");
            const recoveryOnly = count > 0 && trainingSessions.length === 0;
            const minutes = trainingSessions.reduce((total, session) => total + session.elapsedMs, 0) / 60000;
            const heat = recoveryOnly ? 0 : durationHeat(minutes, trainingSessions.length);
            const isSelected = selected === cell.date && dayOpen;
            const isToday = cell.date === today;
            const checkin = checkinsByDate.get(cell.date);
            const sleepOnTime = checkin ? isOnTime(checkin) : null;
            const focusIcons = focusIconsForSessions(cell.sessions);
            const shownIcons = focusIcons.slice(0, 2);
            const extraIcons = Math.max(0, focusIcons.length - shownIcons.length);
            const workoutLabel = compactWorkoutLabel(cell.sessions);
            const beforeStart = Boolean(trainingStartedOn && cell.date < trainingStartedOn);
            const isStartDay = Boolean(trainingStartedOn && cell.date === trainingStartedOn);
            const cellPhase = !trainingStartedOn || !cell.inMonth
              ? "idle"
              : beforeStart ? "before"
                : isStartDay ? "start"
                  : cell.date > today ? "future"
                    : "active";
            const cellLabel = focusIcons.length === 0 ? null
              : focusIcons.length === 1 ? focusShortLabel(focusIcons[0])
                : `${focusShortLabel(focusIcons[0]) ?? "训练"}等`;
            const unloggedStreak = cell.inMonth && count === 0 && (cellPhase === "active" || cellPhase === "start");
            const periodMark = healthRangeOnDate(cell.date, state.healthRanges, "period");
            const acneMark = healthRangeOnDate(cell.date, state.healthRanges, "acne");
            const hasAnyRecord = count > 0 || Boolean(checkin) || Boolean(periodMark) || Boolean(acneMark);
            return (
              <button
                key={cell.date}
                id={`day-${cell.date}`}
                type="button"
                data-testid={`day-${cell.date}`}
                aria-pressed={isSelected}
                aria-label={`${cell.date}${beforeStart ? "，训练起点之前" : isStartDay ? "，训练起点" : ""}${recoveryOnly ? "，恢复日" : ""}${unloggedStreak ? "，坚持区间尚未细记" : ""}${workoutLabel ? `，训练 ${workoutLabel}` : unloggedStreak || recoveryOnly ? "" : "，无训练"}${minutes > 0 ? `，${formatDuration(minutes * 60000)}` : ""}${checkin ? (sleepOnTime ? "，早睡达标" : "，早睡未达标") : ""}${periodMark ? `，${HEALTH_RANGE_LABEL.period}第 ${periodMark.dayIndex} 天` : ""}${acneMark ? `，${HEALTH_RANGE_LABEL.acne}第 ${acneMark.dayIndex} 天` : ""}`}
                data-heat={heat || undefined}
                data-phase={cellPhase}
                data-kind={unloggedStreak ? "unlogged" : recoveryOnly ? "recovery" : undefined}
                data-period={periodMark ? "true" : "false"}
                data-acne={acneMark ? "true" : "false"}
                data-selected={isSelected ? "true" : "false"}
                data-today={isToday ? "true" : "false"}
                onClick={() => openDay(cell.date)}
                className={[
                  "cal-glass flex h-full min-h-0 flex-col rounded-[12px] p-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 focus-visible:ring-offset-transparent sm:rounded-[14px] sm:p-2",
                  !hasAnyRecord && (!cell.inMonth || beforeStart) ? "opacity-40" : "",
                  !cell.inMonth && !hasAnyRecord && !heat && !recoveryOnly ? "bg-transparent shadow-none backdrop-blur-none" : "",
                ].join(" ")}
              >
                <span className="cal-dayhead flex shrink-0 items-start justify-between gap-0.5" data-zone="head">
                  <span className={`cal-daynum${isToday ? " is-today" : ""}`}>{Number(cell.date.slice(-2))}</span>
                  {checkin ? (
                    <span
                      role="img"
                      aria-label={sleepOnTime ? "早睡达标" : "早睡未达标"}
                      title={sleepOnTime ? "早睡达标" : "早睡未达标"}
                      className={`inline-flex shrink-0 items-center justify-center ${sleepOnTime ? "drop-shadow-[0_0_6px_rgba(245,185,66,0.45)]" : "opacity-40"}`}
                    >
                      <MoonIcon className="size-3.5 sm:size-4" />
                    </span>
                  ) : null}
                </span>

                <span className="cal-cell-body flex min-h-0 flex-1 flex-col items-center justify-center" data-zone="body">
                  {shownIcons.length > 0 ? (
                    <span className="cal-cell-content">
                      <span className="cal-cell-icon-row">
                        {shownIcons.map((name) => (
                          <DesignIcon key={name} name={name} className="size-5 sm:size-6" />
                        ))}
                        {extraIcons > 0 ? <span className="cal-cell-extra">+{extraIcons}</span> : null}
                      </span>
                      {cellLabel ? <span className="cal-cell-label">{cellLabel}</span> : null}
                    </span>
                  ) : unloggedStreak ? (
                    <span className="cal-cell-content" title="坚持区间，尚未细记">
                      <UnloggedIcon className="size-5 opacity-60 sm:size-6" />
                      <span className="cal-cell-label is-unlogged">未记</span>
                    </span>
                  ) : count > 0 ? (
                    <span className="cal-cell-content">
                      <DesignIcon name="sport" className="size-5 sm:size-6" />
                      {cellLabel ? <span className="cal-cell-label">{cellLabel}</span> : null}
                    </span>
                  ) : null}
                </span>

              </button>
            );
          })}
        </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-muted-foreground sm:text-[11px]" aria-label="图例">
          <span className="opacity-70">按时长</span>
          <span className="inline-flex items-center gap-1"><span className="heat-1 inline-block size-2.5 rounded-sm" />短</span>
          <span className="inline-flex items-center gap-1"><span className="heat-2 inline-block size-2.5 rounded-sm" />中</span>
          <span className="inline-flex items-center gap-1"><span className="heat-3 inline-block size-2.5 rounded-sm" />长</span>
          <span className="inline-flex items-center gap-1"><span className="heat-4 inline-block size-2.5 rounded-sm" />很长</span>
          <span className="inline-flex items-center gap-1"><span className="unlogged-swatch inline-block size-2.5 rounded-sm" />未记</span>
          <span className="inline-flex items-center gap-1"><span className="recovery-swatch inline-block size-2.5 rounded-sm" />恢复</span>
          <span className="inline-flex items-center gap-1"><MoonIcon className="size-2.5" />早睡</span>
          <span className="inline-flex items-center gap-1"><span className="cal-legend-rail is-period" />姨妈</span>
          <span className="inline-flex items-center gap-1"><span className="cal-legend-rail is-acne" />长痘</span>
        </div>
      </section>

      <Dialog open={dayOpen && Boolean(selected)} onOpenChange={(open) => { if (!open) closeDay(); }}>
        <DialogContent data-testid="day-panel" className="max-h-[88vh] overflow-y-auto sm:max-w-lg" showCloseButton>
          <DialogHeader className="border-b border-foreground/6 pb-3 pr-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <DialogTitle className="flex flex-wrap items-center gap-2 tabular-nums">
                  <span>{selected}</span>
                  {selectedCheckin ? (
                    <span
                      data-testid="day-sleep"
                      className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 font-sans text-[11px] font-medium text-foreground/80"
                    >
                      <MoonIcon className="size-3" />
                      {isOnTime(selectedCheckin) ? "早睡已打卡" : "早睡未达标"}
                    </span>
                  ) : null}
                </DialogTitle>
                <DialogDescription className="mt-1">
                  {selected && selected > today
                    ? "未来的日子，还不能补记训练。"
                    : creating
                      ? (selectedSessions.length > 0 ? "再记一条锻炼或恢复记录" : "直接切换锻炼/恢复并填写，保存后写入云端")
                      : editing
                        ? `${editing.isSample ? "示例记录 · " : ""}可直接修改或删除这一天的记录`
                        : "记录这一天的锻炼或恢复"}
                </DialogDescription>
              </div>
              <Button
                type="button"
                variant={selectedCheckin ? "secondary" : "outline"}
                className="h-8 shrink-0 px-2.5 text-xs"
                data-testid="add-day-sleep"
                aria-pressed={Boolean(selectedCheckin)}
                disabled={!selected || selected > today}
                title={selected && selected > today ? "不能给未来的日期打卡" : selectedCheckin ? "取消这一天的早睡打卡" : "一键打卡这一天的早睡"}
                onClick={() => toggleSleep(selected)}
              >{selectedCheckin ? <><CheckIcon />已打卡</> : <><MoonIcon />记早睡</>}</Button>
            </div>
          </DialogHeader>

          {selectedHealthMarks.length > 0 ? (
            <div className="space-y-1.5">
              {selectedHealthMarks.map((mark) => (
                <div
                  key={mark.range.id}
                  data-testid={`day-health-${mark.range.kind}`}
                  className={`cal-health-card is-${mark.range.kind} rounded-xl px-3 py-2`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`cal-health-dot is-${mark.range.kind}`} aria-hidden="true" />
                    <span className="text-xs font-medium">
                      {HEALTH_RANGE_LABEL[mark.range.kind]} · 第 {mark.dayIndex}/{mark.dayCount} 天
                    </span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {mark.range.start} — {mark.range.end}
                    </span>
                    <button
                      type="button"
                      className="ml-auto text-xs text-muted-foreground underline underline-offset-2"
                      onClick={() => {
                        const targetDate = selected;
                        closeDay();
                        openHealth(mark.range.kind, targetDate, mark.range);
                      }}
                    >编辑</button>
                  </div>
                  {mark.range.kind === "acne" && selectedSessions.some((session) => session.dayType === "recovery") ? (
                    <p className="mt-1 text-[11px] text-destructive">这天还记了恢复日，两者互斥；请删掉恢复记录或调整长痘区间。</p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          {selected && selected > today ? (
            <div className="rounded-2xl bg-secondary/50 px-4 py-6 text-center">
              <AssistantMascot mood="comfort" size={56} className="mx-auto mb-1" />
              <p className="text-sm font-medium">未来的日子，还不能补记</p>
              <p className="mt-1 text-xs text-muted-foreground">到当天再记，或先回看已练的日子。</p>
              <Button type="button" variant="outline" className="mt-4 h-9" onClick={closeDay}>关闭</Button>
            </div>
          ) : (
            <div className="space-y-3">
              {selectedSessions.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="当天记录">
                  {selectedSessions.map((session) => {
                    const active = !creating && editing?.id === session.id;
                    const burn = session.dayType === "recovery" ? null : estimateCompletedSessionKcal(session, state.bodyMetrics ?? []);
                    const label = session.dayType === "recovery"
                      ? "恢复日"
                      : `${session.name || DAY_LABEL[session.dayType]} · ${formatDuration(session.elapsedMs)}`;
                    return (
                      <button
                        key={session.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => switchToSession(session)}
                        className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition-colors ${
                          active
                            ? "bg-primary font-medium text-primary-foreground"
                            : "bg-secondary text-foreground hover:bg-secondary/80"
                        }`}
                      >
                        {session.dayType !== "recovery" ? <ModeIcon mode={session.mode} colored className="h-3.5 w-4.5" /> : null}
                        <span className="truncate">{label}</span>
                        {burn != null && active ? (
                          <span className="font-digit text-[10px] opacity-85">{formatKcal(burn)}kcal</span>
                        ) : null}
                      </button>
                    );
                  })}
                  {selected && selected <= today ? (
                    <button
                      type="button"
                      data-testid="add-day-record"
                      aria-pressed={Boolean(creating)}
                      onClick={startNewOnSelected}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition-colors ${
                        creating
                          ? "bg-primary font-medium text-primary-foreground"
                          : "border border-dashed border-foreground/20 bg-transparent text-muted-foreground hover:border-primary/50 hover:text-primary"
                      }`}
                    >
                      <AddRecordIcon className="size-3.5" />
                      再记一笔
                    </button>
                  ) : null}
                </div>
              ) : null}

              {creating && selected && trainingStartedOn && selected < trainingStartedOn ? (
                <p className="rounded-xl bg-secondary/50 px-3 py-2 text-[11px] text-muted-foreground">
                  这天在训练起点（{trainingStartedOn}）之前；如果记得练过，也可以直接补记。
                </p>
              ) : null}

              {draft ? (
                <EditForm
                  key={draft.id}
                  session={draft}
                  today={today}
                  errors={errors}
                  isNew={Boolean(creating)}
                  confirmDelete={confirmDelete}
                  onRequestDelete={() => setConfirmDelete(true)}
                  onCancelDelete={() => setConfirmDelete(false)}
                  onConfirmDelete={deleteCurrentSession}
                  onChange={(next) => {
                    if (creating) setCreating(next);
                    else setEditing(next);
                  }}
                  onCancel={closeDay}
                  onSave={() => {
                    const nextErrors = validateCompletedEdit(draft, today, state.healthRanges);
                    setErrors(nextErrors);
                    if (nextErrors.length > 0) return;
                    if (creating) {
                      dispatch({ type: "add-completed", session: draft, today });
                    } else {
                      const previous = state.sessions.find((session) => session.id === draft.id);
                      const keep = new Set((draft.photos ?? []).map((photo) => photo.path));
                      const removed = (previous?.photos ?? []).map((photo) => photo.path).filter((path) => !keep.has(path));
                      if (removed.length > 0) void removeSessionPhotos(removed);
                      dispatch({ type: "replace-session", session: draft, today });
                    }
                    setSelected(draft.date);
                    setCursor(new Date(parseLocalDate(draft.date).getFullYear(), parseLocalDate(draft.date).getMonth(), 1));
                    setCreating(null);
                    setEditing(null);
                    setConfirmDelete(false);
                    setDayOpen(false);
                  }}
                />
              ) : null}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={startOpen} onOpenChange={setStartOpen}>
        <DialogContent className="sm:max-w-md" showCloseButton>
          <DialogHeader>
            <DialogTitle>设置训练起点</DialogTitle>
            <DialogDescription>
              适合「早就开始练、只是没记明细」。例如六月开练就选 6 月某一天。这不会自动生成假记录；记得的日子再点进去补部位。
            </DialogDescription>
          </DialogHeader>
          <label className="block text-xs" htmlFor="calendar-training-start">开始日期
            <input
              id="calendar-training-start"
              type="date"
              max={today}
              value={startDraft}
              onChange={(event) => setStartDraft(event.target.value)}
              className="mt-1 h-9 w-full rounded-lg border bg-card px-2"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              className="h-9"
              disabled={!startDraft || startDraft > today}
              onClick={() => {
                dispatch({ type: "patch-settings", trainingStartedOn: startDraft });
                setStartOpen(false);
              }}
            >
              保存起点
            </Button>
            {trainingStartedOn ? (
              <Button
                type="button"
                variant="outline"
                className="h-9"
                onClick={() => {
                  dispatch({ type: "patch-settings", trainingStartedOn: "" });
                  setStartOpen(false);
                }}
              >
                清除
              </Button>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>

      <HealthRangeDialog
        open={healthOpen}
        kind={healthKind}
        defaultBatchDate={selected ?? today}
        ranges={state.healthRanges}
        draft={healthDraft}
        errors={healthErrors}
        onOpenChange={(open) => { setHealthOpen(open); if (!open) setHealthErrors([]); }}
        onKindChange={changeHealthKind}
        onDraftChange={setHealthDraft}
        onSave={saveHealth}
        onEdit={(range) => openHealth(range.kind, range.start, range)}
        onDelete={deleteHealth}
        onCreateCycles={createHealthCycles}
      />
    </div>
  );
}

function EditForm({
  session,
  today,
  errors,
  isNew = false,
  confirmDelete = false,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onChange,
  onCancel,
  onSave,
}: {
  session: CompletedSession;
  today: string;
  errors: string[];
  isNew?: boolean;
  confirmDelete?: boolean;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onChange: (session: CompletedSession) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const { state } = useStore();
  const customExercises = state.customExercises ?? [];
  const [addError, setAddError] = useState("");
  const [detailOpen, setDetailOpen] = useState(() => !isNew || session.exercises.length > 0);
  const prevSportRef = useRef<CompletedSession | null>(null);
  const minutes = Math.max(0, Math.round(session.elapsedMs / 60000));
  const activeFocuses = focusesFromSession(session);
  const recoverySelected = session.dayType === "recovery" && activeFocuses.length === 0;

  function switchState(nextState: "rest" | "sport") {
    if (nextState === "rest") {
      if (!recoverySelected) prevSportRef.current = session;
      const noon = localDateTime(session.date, "12:00")?.toISOString();
      onChange({
        ...session,
        dayType: "recovery",
        name: "恢复活动",
        exercises: [],
        elapsedMs: 0,
        startedAt: noon ?? session.startedAt,
        completedAt: noon ?? session.completedAt,
      });
      return;
    }
    const saved = prevSportRef.current;
    if (saved) {
      onChange(withSessionDate({
        ...saved,
        notes: session.notes,
        photos: session.photos,
      }, session.date));
      return;
    }
    const start = localDateTime(session.date, "09:00")?.toISOString() ?? session.startedAt;
    const restoredMinutes = Math.max(1, Math.round(session.elapsedMs / 60_000)) || 30;
    onChange(withDurationMinutes({
      ...session,
      dayType: "custom",
      name: "",
      startedAt: start,
    }, String(restoredMinutes)));
  }

  return (
    <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-foreground">当天状态</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {recoverySelected ? "恢复日只记休息，不用填时长、环境和动作。" : "可多选部位；记不清动作时只选部位也能保存。"}
          </p>
        </div>
        <DayStateSwitch
          value={recoverySelected ? "rest" : "sport"}
          restLabel="恢复"
          sportLabel="锻炼"
          ariaLabel="当天是锻炼还是恢复"
          testId="calendar-state-switch"
          onChange={switchState}
        />
      </div>

      {recoverySelected ? null : (
        <div>
          <p className="text-xs font-medium text-foreground">锻炼部位</p>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="锻炼部位">
            {FOCUS_ORDER.map((focus) => {
              const isActive = activeFocuses.includes(focus);
              return (
                <button
                  key={focus}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onChange(toggleFocus({ ...session, dayType: session.dayType === "recovery" ? "custom" : session.dayType }, focus))}
                  className={`rounded-full px-2.5 py-1.5 text-xs transition-colors ${isActive ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground hover:bg-secondary/80"}`}
                >
                  {FOCUS_LABEL[focus]}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {recoverySelected ? null : (
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs" htmlFor="edit-mode">环境
            <select id="edit-mode" value={session.mode} onChange={(event) => {
              const mode = event.target.value as Mode;
              const keep = session.exercises.filter((exercise) => mode === "travel" ? exercise.equipment !== "dumbbell" : true);
              onChange({ ...session, mode, exercises: keep });
            }} className="mt-1 h-8 w-full rounded-lg border bg-card px-1">
              <option value="home">居家哑铃</option>
              <option value="travel">出差徒手</option>
            </select>
          </label>
          <label className="text-xs" htmlFor="edit-minutes">时长（分钟）
            <input id="edit-minutes" inputMode="numeric" value={minutes} onChange={(event) => { if (/^\d{0,3}$/.test(event.target.value)) onChange(withDurationMinutes(session, event.target.value || "0")); }} className="mt-1 h-8 w-full rounded-lg border bg-card px-2" />
          </label>
        </div>
      )}

      <label className="block text-xs" htmlFor="edit-date">日期
        <input id="edit-date" type="date" max={today} value={session.date} onChange={(event) => {
          const nextDate = event.target.value;
          if (recoverySelected) {
            const noon = localDateTime(nextDate, "12:00")?.toISOString();
            onChange({
              ...session,
              date: nextDate,
              startedAt: noon ?? session.startedAt,
              completedAt: noon ?? session.completedAt,
              elapsedMs: 0,
            });
            return;
          }
          onChange(withSessionDate(session, nextDate));
        }} className="mt-1 h-8 w-full rounded-lg border bg-card px-2" />
      </label>

      <label className="block text-xs" htmlFor="edit-notes">备注
        <Textarea id="edit-notes" maxLength={200} value={session.notes} onChange={(event) => onChange({ ...session, notes: event.target.value })} className="mt-1" placeholder={recoverySelected ? "可选，比如拉伸、散步、睡眠" : "可选，比如练完感觉、场地"} />
      </label>

      <SessionPhotoEditor
        sessionId={session.id}
        photos={session.photos ?? []}
        onChange={(photos) => onChange({ ...session, photos: photos.length > 0 ? photos : undefined })}
      />

      {recoverySelected ? null : isNew && !detailOpen ? (
        <button
          type="button"
          className="text-xs font-medium text-primary underline-offset-2 hover:underline"
          onClick={() => setDetailOpen(true)}
        >
          补充动作与组数（可选）
        </button>
      ) : (
        <div className="space-y-2 rounded-xl bg-secondary/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium">动作与组数</p>
            {isNew ? (
              <button type="button" className="text-[11px] text-muted-foreground underline" onClick={() => setDetailOpen(false)}>收起</button>
            ) : null}
          </div>
          {session.exercises.length === 0 ? <p className="text-[11px] text-muted-foreground">还没加动作。只记部位也可以直接保存。</p> : null}
          {session.exercises.map((exercise, exerciseIndex) => (
            <fieldset key={exercise.instanceId} className="space-y-1 rounded-lg bg-background/80 p-2 ring-1 ring-foreground/10">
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
            customExercises={customExercises}
            addedIds={session.exercises.map((exercise) => exercise.exerciseId)}
            onAdd={(exercise) => {
              const result = addHistoryExercise(session, exercise.id, createId("ex"), customExercises);
              if (result.error) setAddError(result.error);
              else { setAddError(""); onChange(result.session); }
            }}
          />
        </div>
      )}

      {addError ? <p role="alert" className="text-xs text-destructive">{addError}</p> : null}
      {errors.length > 0 ? <ul role="alert" className="text-xs text-destructive">{errors.map((error) => <li key={error}>{error}</li>)}</ul> : null}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button type="submit" className="h-8"><SaveIcon />{isNew ? "保存记录" : "保存修改"}</Button>
        <Button type="button" variant="outline" className="h-8" onClick={onCancel}>取消</Button>
        {!isNew ? (
          confirmDelete ? (
            <div className="ml-auto flex items-center gap-1.5" role="group" aria-label="确认删除">
              <Button type="button" variant="destructive" className="h-8" data-testid="confirm-delete-day-record" onClick={onConfirmDelete}>确认删除</Button>
              <Button type="button" variant="outline" className="h-8" onClick={onCancelDelete}>不删了</Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="destructive"
              className="ml-auto h-8"
              data-testid="delete-day-record"
              title="删除这条记录"
              onClick={onRequestDelete}
            ><TrashIcon />删除</Button>
          )
        ) : null}
      </div>
    </form>
  );
}

/** 月历格子里的运动摘要：多部位压成「胸·背」，过长截断。 */
function compactWorkoutLabel(sessions: CompletedSession[]): string {
  if (sessions.length === 0) return "";
  const parts: string[] = [];
  for (const session of sessions) {
    const raw = (session.name || DAY_LABEL[session.dayType] || "").trim();
    if (!raw) continue;
    for (const chunk of raw.split("、")) {
      const short = chunk
        .replace(/^练/, "")
        .replace(/^全身/, "")
        .replace(/活动$/, "")
        .trim();
      if (short && !parts.includes(short)) parts.push(short);
    }
  }
  if (parts.length === 0) return sessions.length > 1 ? `${sessions.length}练` : "训练";
  if (parts.length <= 2) return parts.join("·");
  return `${parts.slice(0, 2).join("·")}+`;
}

function discardUnsavedPhotos(
  creating: CompletedSession | null,
  editing: CompletedSession | null,
  sessions: CompletedSession[],
) {
  if (creating?.photos?.length) {
    void removeSessionPhotos(creating.photos.map((photo) => photo.path));
    return;
  }
  if (!editing) return;
  const original = sessions.find((session) => session.id === editing.id);
  const keep = new Set((original?.photos ?? []).map((photo) => photo.path));
  const orphans = (editing.photos ?? []).map((photo) => photo.path).filter((path) => !keep.has(path));
  if (orphans.length > 0) void removeSessionPhotos(orphans);
}

function blankSession(date: string, goal: Goal, mode: Mode): CompletedSession {
  const started = localDateTime(date, "09:00");
  const ended = localDateTime(date, "09:30");
  const startedAt = started?.toISOString() ?? new Date().toISOString();
  return {
    id: createId("sess"),
    startedAt,
    completedAt: ended?.toISOString() ?? startedAt,
    elapsedMs: 30 * 60_000,
    date,
    mode,
    goal,
    dayType: "custom",
    name: "",
    notes: "",
    exercises: [],
    isSample: false,
  };
}

function blankHealthRange(date: string, kind: HealthRangeKind): HealthRange {
  return {
    id: createId("hr"),
    kind,
    start: date,
    end: date,
    note: "",
    createdAt: new Date().toISOString(),
  };
}

function focusToDayType(focus: SessionFocus): DayType {
  if (focus === "chest" || focus === "shoulders") return "push";
  if (focus === "back" || focus === "arms") return "pull";
  if (focus === "legs" || focus === "glutes") return "legs";
  if (focus === "core") return "core";
  return "custom";
}

function dayTypeFromFocuses(focuses: SessionFocus[]): DayType {
  if (focuses.length === 0) return "custom";
  if (focuses.length === 1) return focusToDayType(focuses[0]);
  const types = new Set(focuses.map(focusToDayType));
  return types.size === 1 ? [...types][0] : "custom";
}

function nameFromFocuses(focuses: SessionFocus[]): string {
  return focuses.map((focus) => FOCUS_LABEL[focus]).join("、");
}

function toggleFocus(session: CompletedSession, focus: SessionFocus): CompletedSession {
  const current = focusesFromSession(session);
  const next = current.includes(focus) ? current.filter((item) => item !== focus) : [...current, focus];
  const ordered = FOCUS_ORDER.filter((item) => next.includes(item));
  return {
    ...session,
    dayType: dayTypeFromFocuses(ordered),
    name: nameFromFocuses(ordered),
  };
}

function numberOrUndefined(raw: string): number | undefined | null {
  const trimmed = raw.trim();
  if (trimmed === "") return undefined;
  if (!/^\d+$/.test(trimmed)) return null;
  return Number(trimmed);
}

function withDurationMinutes(session: CompletedSession, raw: string): CompletedSession {
  const minutes = Number(raw);
  if (!Number.isInteger(minutes) || minutes < 0) return session;
  const start = localDateTime(session.date, clockFromIso(session.startedAt));
  if (!start) return session;
  const elapsedMs = minutes * 60_000;
  return {
    ...session,
    startedAt: start.toISOString(),
    completedAt: new Date(start.getTime() + elapsedMs).toISOString(),
    elapsedMs,
  };
}

function withSessionDate(session: CompletedSession, nextDate: string): CompletedSession {
  const start = localDateTime(nextDate, clockFromIso(session.startedAt));
  if (!start) return { ...session, date: nextDate };
  return {
    ...session,
    date: nextDate,
    startedAt: start.toISOString(),
    completedAt: new Date(start.getTime() + session.elapsedMs).toISOString(),
  };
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
