"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { GOAL_LABEL, GOAL_SUMMARY } from "@/lib/copy";
import { formatLocalDate, isoWeekKey, parseLocalDate } from "@/lib/dates";
import { getCoaching } from "@/lib/coaching";
import { getExercise } from "@/lib/exercises";
import { EffortGuide } from "@/components/effort-guide";
import { DesignIcon, EquipmentIcon, SetsIcon } from "@/components/marks";
import { ExercisePicker } from "@/components/exercise-picker";
import { resolveMode } from "@/lib/mode";
import { buildFocusPlan, buildWorkout, FOCUS_LABEL, FOCUS_ORDER, isSessionFocus, recommendedWeek, WEEKDAY_LABELS, type SessionFocus } from "@/lib/programs";
import { DEFAULT_DUMBBELL_KG, type Exercise, type PlannedExercise, type WeekFocusChoice } from "@/lib/types";
import { draftToTemplate } from "@/lib/templates";
import { createActiveSession, exerciseRecord, lastWeight, validateCompletedEdit } from "@/lib/session";
import { createId } from "@/lib/format";
import { ModePanel } from "@/components/mode-panel";
import { SleepCheckinCard } from "@/components/sleep-checkin-card";
import { HeroCarousel } from "@/components/hero-carousel";
import { ExerciseInfo } from "@/components/exercise-info";
import { PoseSteps } from "@/components/pose-steps";
import { useStore } from "@/components/store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AddRecordIcon, CheckIcon, InfoIcon, MoveDownIcon, MoveUpIcon, SaveIcon, TrashIcon } from "@/components/pictograms";
import type { CompletedSession } from "@/lib/types";
import type { DayPlan } from "@/lib/programs";

export function TodayView() {
  const router = useRouter();
  const { state, dispatch } = useStore();
  const today = new Date();
  const resolved = resolveMode(state.settings, today);
  const week = recommendedWeek(state.settings, today);
  const doneDates = new Set(state.sessions.filter((session) => !session.isSample && session.dayType !== "recovery").map((session) => session.date));
  const weekKey = isoWeekKey(today);
  const weekFocus = state.settings.weekFocus?.[weekKey] ?? {};
  const [focus, setFocus] = useState<SessionFocus | "week">("week");
  const [selectedDate, setSelectedDate] = useState(() => {
    const initial = recommendedWeek(state.settings, today);
    const todayKey = formatLocalDate(today);
    return initial.find((day) => day.isToday && day.kind === "train")?.date
      ?? initial.find((day) => day.date >= todayKey && day.kind === "train")?.date
      ?? initial.find((day) => day.kind === "train")?.date
      ?? todayKey;
  });
  const [arranged, setArranged] = useState<PlannedExercise[] | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [savedId, setSavedId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const selected = week.find((day) => day.date === selectedDate) ?? week.find((day) => day.isToday) ?? week[0];
  const activeFocus = focus === "week" ? selected.focus : focus;
  const focusPlan = activeFocus
    ? buildFocusPlan(state.settings, focus === "week" ? parseLocalDate(selected.date) : today, activeFocus)
    : null;
  const dayPlan = !activeFocus && focus === "week" && selected.kind === "train" && selected.dayType
    ? buildWorkout(state.settings, parseLocalDate(selected.date), selected.dayType)
    : null;
  const shown = focusPlan ?? dayPlan;
  const exercises = arranged ?? shown?.exercises ?? [];
  const detailExercise = detailId ? getExercise(detailId) : null;
  const detailIndex = detailId ? exercises.findIndex((item) => item.exerciseId === detailId) : -1;
  const detailItem = detailIndex >= 0 ? exercises[detailIndex] : null;
  const detailCoaching = detailExercise ? getCoaching(detailExercise.id) : null;
  useEffect(() => {
    setArranged(null);
    setSavedId(null);
  }, [focus, selectedDate, activeFocus, state.settings.mode, state.settings.goal, state.settings.experience, state.settings.frequency, state.settings.weekFocus]);

  function moveLocal(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= exercises.length) return;
    const next = [...exercises];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setArranged(next);
    setSavedId(null);
  }

  function changeWeekFocus(weekday: number, value: string) {
    let choice: WeekFocusChoice | null = null;
    if (value === "rest") choice = "rest";
    else if (value !== "" && isSessionFocus(value)) choice = value;
    else if (value !== "") return;
    dispatch({ type: "set-week-focus", weekKey, weekday, focus: choice });
  }

  /** 用不带个人偏好的设置重算一次，供清空某个字段或「恢复推荐」时取默认值。 */
  function recommendedFor(exerciseId: string): PlannedExercise | null {
    const clean = { ...state.settings, exercisePrefs: {} };
    const date = focus === "week" ? parseLocalDate(selected.date) : today;
    const plan = activeFocus
      ? buildFocusPlan(clean, date, activeFocus)
      : focus === "week" && selected.kind === "train" && selected.dayType
        ? buildWorkout(clean, date, selected.dayType)
        : null;
    return plan?.exercises.find((item) => item.exerciseId === exerciseId) ?? null;
  }

  function changePrescription(index: number, patch: PrescriptionPatch) {
    const item = exercises[index];
    if (!item) return;
    const base = recommendedFor(item.exerciseId);
    const next: PlannedExercise = { ...item };
    if ("sets" in patch) next.sets = patch.sets ?? base?.sets ?? next.sets;
    if ("weightKg" in patch) next.weightKg = patch.weightKg;
    setArranged(exercises.map((current, position) => (position === index ? next : current)));
    setSavedId(null);
    dispatch({ type: "patch-exercise-pref", exerciseId: item.exerciseId, patch });
  }

  function resetPrescription(index: number) {
    const item = exercises[index];
    if (!item) return;
    const base = recommendedFor(item.exerciseId);
    const next: PlannedExercise = base ? { ...item, ...base, weightKg: undefined } : { ...item, weightKg: undefined };
    setArranged(exercises.map((current, position) => (position === index ? next : current)));
    setSavedId(null);
    dispatch({ type: "reset-exercise-pref", exerciseId: item.exerciseId });
  }

  /** 单只重量：个人设置 > 上次真实记录 > 默认 3 kg。徒手动作不填重量。 */
  function displayWeight(exerciseId: string, weightKg?: number): number | undefined {
    if (getExercise(exerciseId)?.equipment !== "dumbbell") return undefined;
    return weightKg ?? lastWeight(state.sessions, exerciseId) ?? DEFAULT_DUMBBELL_KG;
  }

  function withEffectiveWeights(list: PlannedExercise[]): PlannedExercise[] {
    return list.map((item) => ({ ...item, weightKg: displayWeight(item.exerciseId, item.weightKg) }));
  }

  function start(target: DayPlan, list: PlannedExercise[]) {
    if (state.active) {
      setError("有一次训练还没结束。请先完成或放弃，再开始新的。");
      return;
    }
    if (list.length === 0) return;
    const session = createActiveSession({
      id: createId("sess"),
      nowIso: new Date().toISOString(),
      date: formatLocalDate(today),
      mode: target.mode,
      goal: target.goal,
      dayType: target.dayType,
      name: target.title,
      exercises: list,
      history: state.sessions,
    });
    dispatch({ type: "start", session });
    router.push("/train");
  }

  function saveToday(target: DayPlan, list: PlannedExercise[]) {
    if (list.length === 0) return;
    const minutes = Math.max(1, Math.min(360, Math.round(target.estimatedMin || 30)));
    const completedAt = new Date().toISOString();
    const startedAt = new Date(Date.now() - minutes * 60_000).toISOString();
    const id = createId("sess");
    const session: CompletedSession = {
      id,
      startedAt,
      completedAt,
      elapsedMs: minutes * 60_000,
      date: formatLocalDate(today),
      mode: target.mode,
      goal: target.goal,
      dayType: target.dayType,
      name: target.title,
      notes: "",
      isSample: false,
      exercises: list.map((planned, index) => {
        const record = exerciseRecord(planned.exerciseId, planned, `${id}_${index + 1}`);
        return { ...record, sets: record.sets.map((set) => ({ ...set, done: true })) };
      }),
    };
    const problems = validateCompletedEdit(session, formatLocalDate(today));
    if (problems.length > 0) {
      setError(problems[0]);
      return;
    }
    dispatch({ type: "add-completed", session, today: formatLocalDate(today) });
    setSavedId(id);
    setError(undefined);
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div data-testid="scene-bar" className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-1 py-1 sm:px-2">
        <ModePanel />
        <SleepCheckinCard />
      </div>
      <HeroCarousel />
      {!state.settings.setupDismissed ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary px-4 py-3">
          <p className="inline-flex items-center gap-2 text-sm"><InfoIcon className="size-4 text-primary" />可直接开始 · 设定目标更贴合推荐</p>
          <Button type="button" variant="outline" className="h-9" onClick={() => dispatch({ type: "patch-settings", setupDismissed: true })}>先看看</Button>
        </div>
      ) : null}
      {state.active ? (
        <section className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
          <h2 className="font-heading text-2xl">还有一次训练没结束</h2>
          <p className="mt-2 text-sm text-muted-foreground">仍按开始时的模式保存，切换模式不影响这次训练。</p>
          <Button type="button" className="mt-4 h-10 px-4" onClick={() => router.push("/train")}>继续这次训练</Button>
        </section>
      ) : null}
      <section aria-label="想练的内容">
        <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-8 sm:gap-3">
          {FOCUS_ORDER.map((item) => {
            const active = focus === item;
            return (
              <button
                key={item}
                type="button"
                data-testid={`focus-${item}`}
                aria-pressed={active}
                aria-label={FOCUS_LABEL[item]}
                title={FOCUS_LABEL[item]}
                data-active={active}
                className={`focus-chip group relative flex flex-col items-center justify-center gap-1 rounded-2xl px-1 pb-2 pt-3 transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 ${active ? "text-primary-foreground" : "text-primary"}`}
                onClick={() => setFocus(item)}
              >
                <DesignIcon name={item === "conditioning" ? "conditioning" : item} selected={active} className="size-9 sm:size-10" />
                <span className={`whitespace-nowrap text-[10px] font-medium tracking-wide sm:text-[11px] ${active ? "text-primary-foreground" : "text-foreground/65"}`}>{FOCUS_LABEL[item].replace(/^练/, "")}</span>
              </button>
            );
          })}
        </div>
      </section>
      <section aria-label="本周建议">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm text-muted-foreground">本周 · {resolved.mode === "home" ? "居家" : "出差"}</h2>
          <span className="text-xs text-muted-foreground">{weekKey}</span>
        </div>
        <div className="soft-card mt-3 grid grid-cols-7 gap-0.5 rounded-3xl p-2 sm:gap-1.5 sm:p-3">
          {week.map((day, index) => {
            const chosen = focus === "week" && selected.date === day.date;
            const done = doneDates.has(day.date);
            return (
              <button
                key={day.date}
                type="button"
                data-testid={`week-day-${index + 1}`}
                aria-pressed={chosen}
                aria-label={`周${WEEKDAY_LABELS[index]}${day.isToday ? " 今天" : ""} ${day.label}${done ? " 已完成" : ""}`}
                title={day.label}
                className={`group relative flex min-h-[4.5rem] flex-col items-center justify-start rounded-2xl px-0.5 py-2 text-center transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 sm:min-h-[5rem] sm:px-1 ${chosen ? "bg-primary text-primary-foreground shadow-[0_8px_20px_-10px_var(--primary)]" : day.isToday ? "bg-primary/[0.07] text-primary" : "text-muted-foreground hover:bg-secondary/50"}`}
                onClick={() => { setFocus("week"); setSelectedDate(day.date); }}
              >
                <span className={`block whitespace-nowrap text-[10px] sm:text-xs ${day.isToday ? "font-semibold" : ""}`}>周{WEEKDAY_LABELS[index]}</span>
                <DesignIcon
                  name={day.kind === "train" ? "sport" : "rest"}
                  selected={chosen}
                  className={`mx-auto mt-1.5 size-7 sm:size-9 ${chosen ? "" : day.kind === "rest" ? "opacity-65 saturate-50" : ""}`}
                />
                {day.isToday ? <span aria-hidden="true" className={`mt-1 text-[9px] font-medium ${chosen ? "text-primary-foreground/80" : "text-primary"}`}>今天</span> : null}
                {done ? <span aria-hidden="true" className={`absolute right-1 top-1 flex size-3.5 items-center justify-center rounded-full ${chosen ? "bg-primary-foreground/25 text-primary-foreground" : "bg-primary text-primary-foreground"}`}><CheckIcon className="size-2.5" /></span> : null}
              </button>
            );
          })}
        </div>
        <details data-testid="week-focus-editor" className="soft-card mt-3 rounded-2xl p-4">
          <summary className="cursor-pointer text-sm font-medium">自定义本周部位</summary>
          <p className="mt-2 text-xs text-muted-foreground" title="按推荐=还原当天默认；恢复=当天休息。只改本周。">只改本周（{weekKey}），不影响以后。</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {week.map((day, index) => (
              <label key={day.date} className="block text-xs">
                <span className="mb-1 block text-muted-foreground">周{WEEKDAY_LABELS[index]}</span>
                <select
                  data-testid={`week-focus-${index + 1}`}
                  aria-label={`周${WEEKDAY_LABELS[index]}训练部位`}
                  value={weekFocus[String(index + 1)] ?? ""}
                  onChange={(event) => changeWeekFocus(index + 1, event.target.value)}
                  className="h-9 w-full rounded-lg border border-foreground/15 bg-background px-2 text-xs"
                >
                  <option value="">按推荐</option>
                  <option value="rest">恢复</option>
                  {FOCUS_ORDER.map((item) => <option key={item} value={item}>{FOCUS_LABEL[item]}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-9"
              disabled={Object.keys(weekFocus).length === 0}
              onClick={() => dispatch({ type: "clear-week-focus", weekKey })}
            >恢复本周默认</Button>
          </div>
        </details>
      </section>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.8fr)]">
        <article key={`${focus}-${selectedDate}`} className="soft-card min-w-0 animate-in fade-in-0 slide-in-from-bottom-1 rounded-3xl p-5 duration-200 ease-out motion-reduce:animate-none sm:p-6">
          <p className="text-xs text-muted-foreground">{resolved.mode === "home" ? "居家版 · 哑铃" : "出差版 · 徒手"}{focus === "week" ? ` · 周${WEEKDAY_LABELS[selected.weekday - 1]}` : ""}</p>
          <h2 className="mt-1 font-heading text-3xl">{shown ? shown.title : "恢复日"}</h2>
          {shown?.summary ? <p className="mt-2 text-sm text-muted-foreground">{shown.summary}</p> : <p className="mt-2 text-sm text-muted-foreground">休息日。可以点其他训练日，或直接选部位。</p>}
          {shown ? (
            <p
              className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground"
              title={`组数和单只重量（不是两只合计）可直接改，聚焦后按 ↑/↓ 微调。单只默认 ${DEFAULT_DUMBBELL_KG} kg，历史记录会沿用上次重量；次数与组间休息沿用推荐值。`}
            ><InfoIcon className="size-3.5 text-primary" />组数 / 单只可直接改 · ↑↓ 调整</p>
          ) : null}
          {shown ? (
            <ol className="mt-5 space-y-3">
              {exercises.map((item, index) => {
                const exercise = getExercise(item.exerciseId);
                if (!exercise) return null;
                const coaching = getCoaching(exercise.id);
                return (
                  <li
                    key={`${item.exerciseId}-${index}`}
                    draggable
                    onDragStart={() => setDragFrom(index)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => {
                      if (dragFrom == null || dragFrom === index) return;
                      const next = [...exercises];
                      const [moved] = next.splice(dragFrom, 1);
                      next.splice(index, 0, moved);
                      setArranged(next);
                      setSavedId(null);
                      setDragFrom(null);
                    }}
                    className="workout-card cursor-grab rounded-2xl px-3 py-3.5 pl-5 text-sm active:cursor-grabbing sm:px-5"
                  >
                    <div className="flex min-w-0 flex-wrap items-start gap-3">
                      <button
                        type="button"
                        data-testid={`today-detail-${exercise.id}`}
                        aria-label={`查看${exercise.name}详解`}
                        title={`查看${exercise.name}详解`}
                        aria-haspopup="dialog"
                        onClick={() => setDetailId(exercise.id)}
                        className="group flex min-w-0 flex-1 cursor-pointer items-start gap-3 rounded-lg text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                      >
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 font-mono text-xs font-bold text-primary">{String(index + 1).padStart(2, "0")}</span>
                        <span className="min-w-0 flex-1">
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="truncate text-[17px] font-bold tracking-tight group-hover:text-primary">{exercise.name}</span>
                            <InfoIcon className="size-3.5 shrink-0 text-muted-foreground group-hover:text-primary" />
                            {coaching?.muscles ? (
                              <span className="ml-auto inline-flex max-w-[46%] shrink-0 items-center truncate rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                                {coaching.muscles}
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </button>
                      <div className="flex min-w-0 shrink-0 basis-full flex-wrap items-center justify-end gap-2 sm:basis-auto">
                        <PrescriptionList
                          item={item}
                          exercise={exercise}
                          weight={displayWeight(exercise.id, item.weightKg)}
                          onPatch={(patch) => changePrescription(index, patch)}
                        />
                        <span className="inline-flex shrink-0 items-center gap-0.5">
                          <MoveButton label={`上移${exercise.name}`} tip="上移" disabled={index === 0} onClick={() => moveLocal(index, -1)}><MoveUpIcon className="size-4" /></MoveButton>
                          <MoveButton label={`下移${exercise.name}`} tip="下移" disabled={index === exercises.length - 1} onClick={() => moveLocal(index, 1)}><MoveDownIcon className="size-4" /></MoveButton>
                          <MoveButton label={`移除${exercise.name}`} tip="移除" tone="danger" onClick={() => { setArranged(exercises.filter((_, itemIndex) => itemIndex !== index)); setSavedId(null); }}><TrashIcon className="size-4" /></MoveButton>
                        </span>
                      </div>
                    </div>
                    {coaching?.drive ? (
                      <p className="mt-2.5 rounded-xl bg-primary/[0.06] px-3 py-2.5 text-sm font-semibold leading-6 text-foreground">
                        {coaching.drive}
                      </p>
                    ) : null}
                    <details className="group/tip mt-2.5 border-t border-foreground/[0.06] pt-2.5">
                      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary">
                        <InfoIcon className="size-3.5" />发力要点
                        <MoveDownIcon className="size-3.5 transition-transform duration-200 group-open/tip:rotate-180" />
                      </summary>
                      <div className="mt-3"><EffortGuide exerciseId={exercise.id} showMap={false} legacy /></div>
                    </details>
                    {state.settings.exercisePrefs[exercise.id] ? (
                      <button
                        type="button"
                        data-testid={`pref-reset-${exercise.id}`}
                        className="mt-2 inline-flex h-7 items-center rounded-lg px-2 text-[11px] text-primary underline decoration-primary/40 underline-offset-4 hover:bg-secondary hover:decoration-primary"
                        onClick={() => resetPrescription(index)}
                      >恢复推荐</button>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          ) : null}
          {shown ? (
            <details className="soft-card mt-4 rounded-2xl p-4">
              <summary className="cursor-pointer text-sm font-medium">从动作库加入</summary>
              <div className="mt-3">
                <ExercisePicker
                  testId="today-picker"
                  modeLimit={resolved.mode === "travel" ? "travel" : "any"}
                  addedIds={exercises.map((item) => item.exerciseId)}
                  onAdd={(exercise) => {
                    if (exercises.some((item) => item.exerciseId === exercise.id) || exercises.length >= 8) return;
                    const base = exercises[0];
                    if (!base) return;
                    setArranged([...exercises, { ...base, exerciseId: exercise.id, role: "assist" }]);
                    setSavedId(null);
                  }}
                />
              </div>
            </details>
          ) : null}
          {shown && shown.notes.length > 0 ? (
            <details className="mt-4">
              <summary className="cursor-pointer text-sm text-muted-foreground">安排说明</summary>
              <div className="mt-2 space-y-2">{shown.notes.map((note) => <p key={note} className="text-sm leading-6 text-muted-foreground">{note}</p>)}</div>
            </details>
          ) : null}
          {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
          <div className="mt-5 flex flex-wrap gap-2">
            {shown ? (
              <>
                <Button type="button" className="h-10 px-4" data-testid="start-workout" onClick={() => start(shown, withEffectiveWeights(exercises))} disabled={Boolean(state.active)}>开始训练</Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="h-10 px-4"
                  data-testid="save-today-record"
                  title="把这次训练作为一条已完成记录保存到月历"
                  disabled={Boolean(savedId) || exercises.length === 0 || Boolean(state.active)}
                  onClick={() => saveToday(shown, withEffectiveWeights(exercises))}
                ><AddRecordIcon />{savedId ? "已保存" : "保存记录"}</Button>
                <Button type="button" variant="outline" className="h-10 px-4" onClick={() => {
                  if (!shown) return;
                  const name = shown.title.slice(0, 30);
                  dispatch({
                    type: "save-template",
                    template: draftToTemplate({
                      name,
                      mode: shown.mode,
                      dayType: shown.dayType,
                      exercises: withEffectiveWeights(exercises).map((item, index) => ({
                        key: `row_${index + 1}`,
                        exerciseId: item.exerciseId,
                        sets: item.sets,
                        reps: item.reps,
                        durationSec: item.durationSec,
                        restSec: item.restSec,
                        weightKg: item.weightKg,
                      })),
                    }, new Date().toISOString(), createId("tpl")),
                  });
                  setError(undefined);
                  router.push("/plans");
                }}><SaveIcon />存为模板</Button>
              </>
            ) : (
              <Button type="button" variant="outline" className="h-10 px-4" onClick={() => setFocus("core")}>改为练核心</Button>
            )}
          </div>
          {savedId ? (
            <p role="status" data-testid="save-today-feedback" className="mt-2 flex flex-wrap items-center gap-2 text-xs text-primary">
              <CheckIcon className="size-3.5" />已保存到月历
              <button type="button" className="underline underline-offset-2" onClick={() => router.push(`/calendar?date=${formatLocalDate(today)}`)}>查看</button>
            </p>
          ) : null}
          {shown ? <p className="mt-3 text-xs text-muted-foreground">约 {shown.estimatedMin} 分钟</p> : null}
        </article>
        <aside>
          <details className="soft-card rounded-3xl p-5">
            <summary className="cursor-pointer text-sm font-medium">{GOAL_LABEL[state.settings.goal]}的组数参考</summary>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{GOAL_SUMMARY[state.settings.goal]}</p>
          </details>
        </aside>
      </div>
      <Dialog open={Boolean(detailExercise)} onOpenChange={(open) => { if (!open) setDetailId(null); }}>
        <DialogContent data-testid="today-exercise-detail-dialog" className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
          <div aria-hidden="true" className="mx-auto mb-5 h-1 w-10 rounded-full bg-foreground/15" />
          <DialogHeader className="space-y-0">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 font-mono text-sm font-bold text-primary">
                {String(Math.max(1, detailIndex + 1)).padStart(2, "0")}
              </span>
              <div className="min-w-0">
                <DialogTitle className="font-heading text-2xl font-bold tracking-tight">{detailExercise?.name}</DialogTitle>
                {detailCoaching?.muscles ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {splitMuscles(detailCoaching.muscles).map((tag) => (
                      <span key={tag} className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">{tag}</span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
            <DialogDescription className="mt-2 text-xs text-muted-foreground">组数与单只重量可直接调整；教学与安全提示在下方。</DialogDescription>
          </DialogHeader>
          {detailExercise ? (
            <div className="space-y-4">
              {detailItem ? (
                <PrescriptionDetail
                  item={detailItem}
                  exercise={detailExercise}
                  weight={displayWeight(detailExercise.id, detailItem.weightKg)}
                  onPatch={(patch) => changePrescription(detailIndex, patch)}
                />
              ) : null}
              {detailCoaching ? <QuickCue muscles={detailCoaching.muscles} drive={detailCoaching.drive} /> : null}
              <PoseSteps exerciseId={detailExercise.id} name={detailExercise.name} />
              <ExerciseInfo
                exerciseId={detailExercise.id}
                howTo={detailExercise.howTo}
                cues={detailExercise.cues}
                mistakes={detailExercise.mistakes}
                caution={detailExercise.caution}
                showDrive={false}
              />
              {detailIndex >= 0 && state.settings.exercisePrefs[detailExercise.id] ? (
                <button
                  type="button"
                  data-testid={`pref-reset-detail-${detailExercise.id}`}
                  className="inline-flex h-8 items-center rounded-lg px-2 text-xs text-primary underline decoration-primary/40 underline-offset-4 hover:bg-secondary"
                  onClick={() => resetPrescription(detailIndex)}
                >恢复推荐</button>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Tip({ label }: { label: string }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-20 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs font-normal text-background group-hover:block group-focus-visible:block [@media(hover:none)]:group-focus:block">
      {label}
    </span>
  );
}

function MoveButton({ label, tip = label, disabled, tone = "neutral", onClick, children }: { label: string; tip?: string; disabled?: boolean; tone?: "neutral" | "danger"; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={tip}
      disabled={disabled}
      onClick={onClick}
      className={`group relative inline-flex size-8 items-center justify-center rounded-md transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-30 ${tone === "danger" ? "text-destructive/75 hover:bg-destructive/10 hover:text-destructive" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
    >
      {children}
      <Tip label={tip} />
    </button>
  );
}

type PrescriptionPatch = Partial<Pick<PlannedExercise, "sets" | "weightKg">>;

/** 今日列表沿用上个会话之前的紧凑内联处方；弹窗用下方 PrescriptionDetail。 */
function PrescriptionList({ item, exercise, weight, onPatch }: {
  item: PlannedExercise;
  exercise: Exercise;
  weight?: number;
  onPatch: (patch: PrescriptionPatch) => void;
}) {
  const hasWeight = exercise.equipment === "dumbbell";
  return (
    <div className="inline-flex shrink-0 items-center gap-1.5" onDragStart={(event) => event.preventDefault()}>
      <PrefField label={<SetsIcon className="size-3.5" />} unit="组" ariaLabel={`${exercise.name}组数`} testId={`pref-sets-${exercise.id}`} value={item.sets} min={1} max={8} onCommit={(sets) => onPatch({ sets })} />
      {hasWeight ? (
        <>
          <span aria-hidden="true" className="h-3.5 w-px bg-foreground/15" />
          <PrefField label={<EquipmentIcon equipment="dumbbell" className="size-3.5" />} unit="kg" tone="weight" ariaLabel={`${exercise.name}单只哑铃重量`} testId={`pref-weight-${exercise.id}`} value={weight} min={0} max={50} decimals onCommit={(weightKg) => onPatch({ weightKg })} />
        </>
      ) : null}
    </div>
  );
}

function PrefField({ label, unit, ariaLabel, testId, value, min, max, decimals, tone = "neutral", onCommit }: {
  label: ReactNode;
  unit: string;
  ariaLabel: string;
  testId: string;
  value: number | undefined;
  min: number;
  max: number;
  decimals?: boolean;
  tone?: "neutral" | "weight";
  onCommit: (value: number | undefined) => void;
}) {
  const emphasis = tone === "weight";
  return (
    <label className="control-pill cursor-text transition-shadow focus-within:shadow-[0_0_0_2px_color-mix(in_oklch,var(--primary)_28%,transparent)]">
      <span className={`whitespace-nowrap ${emphasis ? "text-primary" : "text-primary/70"}`}>{label}</span>
      <PrefInputInline ariaLabel={ariaLabel} testId={testId} value={value} min={min} max={max} decimals={decimals} onCommit={onCommit} />
      <span className={`whitespace-nowrap text-[11px] ${emphasis ? "text-primary/80" : "text-primary/60"}`}>{unit}</span>
    </label>
  );
}

function PrefInputInline({ ariaLabel, testId, value, min, max, decimals, onCommit }: {
  ariaLabel: string;
  testId: string;
  value: number | undefined;
  min: number;
  max: number;
  decimals?: boolean;
  onCommit: (value: number | undefined) => void;
}) {
  const [draft, setDraft] = useState(value == null ? "" : String(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setDraft(value == null ? "" : String(value));
  }, [value, focused]);

  function nudge(direction: 1 | -1) {
    const parsed = Number.parseFloat(draft);
    const base = Number.isFinite(parsed) ? parsed : value ?? min;
    const clamped = Math.min(max, Math.max(min, base + direction));
    const next = decimals ? Number(clamped.toFixed(2)) : Math.round(clamped);
    setDraft(String(next));
    onCommit(next);
  }

  return (
    <input
      data-testid={testId}
      aria-label={ariaLabel}
      title={`${ariaLabel}：${min}–${max}，聚焦后按 ↑/↓ 可加减 1`}
      className="h-6 w-[2ch] min-w-[2ch] border-0 bg-transparent p-0 text-center text-sm font-semibold tabular-nums text-foreground outline-none [field-sizing:content] placeholder:text-xs placeholder:font-normal placeholder:text-muted-foreground"
      placeholder="–"
      value={draft}
      inputMode={decimals ? "decimal" : "numeric"}
      onFocus={() => setFocused(true)}
      onBlur={() => { setFocused(false); setDraft(value == null ? "" : String(value)); }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        nudge(event.key === "ArrowUp" ? 1 : -1);
      }}
      onChange={(event) => {
        const raw = event.target.value.trim();
        if (!/^[\d.]*$/.test(raw)) return;
        setDraft(raw);
        if (raw === "") { onCommit(undefined); return; }
        const pattern = decimals ? /^\d+(\.\d{1,2})?$/ : /^\d+$/;
        if (!pattern.test(raw)) return;
        const next = Number(raw);
        if (next < min || next > max) return;
        onCommit(next);
      }}
    />
  );
}

function PrescriptionDetail({ item, exercise, weight, onPatch }: {
  item: PlannedExercise;
  exercise: Exercise;
  weight?: number;
  onPatch: (patch: PrescriptionPatch) => void;
}) {
  const hasWeight = exercise.equipment === "dumbbell";
  const [active, setActive] = useState<"sets" | "weight">("sets");

  function step(direction: 1 | -1) {
    if (active === "weight" && hasWeight) {
      const base = weight ?? DEFAULT_DUMBBELL_KG;
      const next = Math.min(50, Math.max(0, Number((base + direction).toFixed(2))));
      onPatch({ weightKg: next });
      return;
    }
    const base = item.sets ?? 4;
    onPatch({ sets: Math.min(8, Math.max(1, Math.round(base + direction))) });
  }

  return (
    <div data-testid="prescription" className="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-2" onDragStart={(event) => event.preventDefault()}>
      <StepperCard
        label="组数"
        unit="组"
        ariaLabel={`${exercise.name}组数`}
        testId={`pref-sets-${exercise.id}`}
        value={item.sets ?? 4}
        min={1}
        max={8}
        active={active === "sets"}
        onActivate={() => setActive("sets")}
        onCommit={(sets) => onPatch({ sets })}
      />
      <div className="flex flex-col items-center justify-center gap-1">
        <button type="button" aria-label={`调大${active === "sets" ? "组数" : "重量"}`} title="调大当前数值" onClick={() => step(1)} className="stepper-btn"><MoveUpIcon className="size-4" /></button>
        <button type="button" aria-label={`调小${active === "sets" ? "组数" : "重量"}`} title="调小当前数值" onClick={() => step(-1)} className="stepper-btn"><MoveDownIcon className="size-4" /></button>
      </div>
      {hasWeight ? (
        <StepperCard
          label="重量"
          unit="kg"
          ariaLabel={`${exercise.name}单只哑铃重量`}
          testId={`pref-weight-${exercise.id}`}
          value={weight ?? DEFAULT_DUMBBELL_KG}
          min={0}
          max={50}
          decimals
          active={active === "weight"}
          onActivate={() => setActive("weight")}
          onCommit={(weightKg) => onPatch({ weightKg })}
        />
      ) : (
        <div className="step-card flex flex-col justify-center">
          <span className="text-[11px] font-medium text-muted-foreground">重量</span>
          <span className="mt-1 text-base font-semibold text-muted-foreground">徒手</span>
        </div>
      )}
    </div>
  );
}

function StepperCard({ label, unit, ariaLabel, testId, value, min, max, decimals, active, onActivate, onCommit }: {
  label: string;
  unit: string;
  ariaLabel: string;
  testId: string;
  value: number;
  min: number;
  max: number;
  decimals?: boolean;
  active: boolean;
  onActivate: () => void;
  onCommit: (value: number | undefined) => void;
}) {
  return (
    <label data-active={active} onPointerDown={onActivate} onFocusCapture={onActivate} className="step-card block min-w-0 cursor-text">
      <span className="block text-[11px] font-medium text-muted-foreground">{label}</span>
      <span className="mt-1 flex items-baseline gap-1.5">
        <PrefInput
          ariaLabel={ariaLabel}
          testId={testId}
          value={value}
          min={min}
          max={max}
          decimals={decimals}
          className="w-[2.4ch] min-w-[2.4ch] font-mono text-2xl font-bold tabular-nums text-foreground"
          onCommit={onCommit}
        />
        <span className="text-xs text-muted-foreground">{unit}</span>
      </span>
    </label>
  );
}

function PrefInput({ ariaLabel, testId, value, min, max, decimals, className, onCommit }: {
  ariaLabel: string;
  testId: string;
  value: number;
  min: number;
  max: number;
  decimals?: boolean;
  className?: string;
  onCommit: (value: number | undefined) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [value, focused]);

  /** 聚焦时按 ↑/↓ 以 1 为步长加减；超出范围停在边界，小数保留原有精度。 */
  function nudge(direction: 1 | -1) {
    const parsed = Number.parseFloat(draft);
    const base = Number.isFinite(parsed) ? parsed : value;
    const clamped = Math.min(max, Math.max(min, base + direction));
    const next = decimals ? Number(clamped.toFixed(2)) : Math.round(clamped);
    setDraft(String(next));
    onCommit(next);
  }

  return (
    <input
      data-testid={testId}
      aria-label={ariaLabel}
      title={`${ariaLabel}：${min}–${max}，聚焦后按 ↑/↓ 可加减 1`}
      className={`border-0 bg-transparent p-0 text-center outline-none placeholder:text-xs placeholder:font-normal placeholder:text-muted-foreground ${className ?? "h-6 w-[2ch] min-w-[2ch] text-sm font-semibold tabular-nums text-foreground"}`}
      placeholder="–"
      value={draft}
      inputMode={decimals ? "decimal" : "numeric"}
      onFocus={() => setFocused(true)}
      onBlur={() => { setFocused(false); setDraft(String(value)); }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        nudge(event.key === "ArrowUp" ? 1 : -1);
      }}
      onChange={(event) => {
        const raw = event.target.value.trim();
        if (!/^[\d.]*$/.test(raw)) return;
        setDraft(raw);
        if (raw === "") { onCommit(undefined); return; }
        const pattern = decimals ? /^\d+(\.\d{1,2})?$/ : /^\d+$/;
        if (!pattern.test(raw)) return;
        const next = Number(raw);
        if (next < min || next > max) return;
        onCommit(next);
      }}
    />
  );
}

function splitMuscles(muscles: string): string[] {
  return muscles.split(/和|与|、|，|,/).map((part) => part.trim()).filter(Boolean);
}

function QuickCue({ muscles, drive, compact = false }: { muscles: string; drive: string; compact?: boolean }) {
  const tags = splitMuscles(muscles);
  return (
    <div
      data-testid="quick-cue"
      className={`relative overflow-hidden rounded-2xl bg-primary/[0.06] ${compact ? "mt-2.5 px-3 py-2.5" : "px-4 py-3.5"}`}
    >
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-primary">核心发力</p>
          <p className={`mt-1 font-semibold leading-6 text-foreground ${compact ? "text-xs" : "text-sm sm:text-[15px]"}`}>{drive}</p>
        </div>
        {tags.length > 0 ? (
          <div className="flex shrink-0 flex-wrap gap-1.5">
            {tags.map((tag) => <span key={tag} className="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-medium text-primary">{tag}</span>)}
          </div>
        ) : null}
      </div>
      {!compact ? (
        <svg aria-hidden="true" viewBox="0 0 120 40" className="pointer-events-none absolute -bottom-2 right-20 hidden h-10 w-28 text-primary/40 sm:block" fill="none">
          <path d="M4 34C34 34 42 10 88 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 5" />
          <path d="M81 5l7 5-7 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
    </div>
  );
}

