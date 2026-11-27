"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DAY_LABEL, MODE_LABEL } from "@/lib/copy";
import { formatLocalDate } from "@/lib/dates";
import { getExercise } from "@/lib/exercises";
import { resolveMode } from "@/lib/mode";
import { buildFocusPlan, buildWorkout, getDayPlan, isSessionFocus, nextTrainDayType } from "@/lib/programs";
import { createActiveSession, planFromTemplate } from "@/lib/session";
import {
  addExerciseToDraft,
  draftFromPlanned,
  draftToTemplate,
  emptyDraft,
  moveDraftExercise,
  patchDraftExercise,
  removeDraftExercise,
  reorderDraftExercise,
  templateToDraft,
  templateUsesDumbbell,
  validateDraft,
  type TemplateDraft,
} from "@/lib/templates";
import { createId } from "@/lib/format";
import type { DayType } from "@/lib/types";
import { ExercisePicker } from "@/components/exercise-picker";
import { ExerciseThumb, ModeIcon } from "@/components/marks";
import { useStore } from "@/components/store";
import { Button } from "@/components/ui/button";
import { AddIcon, EditIcon, InfoIcon, MoveDownIcon, MoveUpIcon, PlayIcon, RemoveIcon, SaveIcon, TrashIcon } from "@/components/pictograms";
import { Input } from "@/components/ui/input";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

const DAY_TYPES: DayType[] = ["push", "pull", "legs", "core", "recovery", "custom"];

export function PlansView() {
  const params = useSearchParams();
  const router = useRouter();
  const { state, dispatch } = useStore();
  const [draft, setDraft] = useState<TemplateDraft | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const initialized = useRef(false);
  const mode = resolveMode(state.settings, new Date()).mode;
  const customExercises = useMemo(() => state.customExercises ?? [], [state.customExercises]);
  const visible = state.templates.filter((template) => showAll || template.mode === "any" || template.mode === mode);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const today = new Date();
    const edit = params.get("edit");
    const add = params.get("add");
    const exerciseId = params.get("exercise");
    const fork = params.get("fork");
    const focus = params.get("focus");
    if (edit) {
      const template = state.templates.find((item) => item.id === edit);
      if (!template) return;
      let next = templateToDraft(template);
      if (add) {
        const exercise = getExercise(add, state.customExercises ?? []);
        if (exercise) {
          const result = addExerciseToDraft(next, exercise, state.settings.goal, createId("row"));
          next = result.draft;
          if (result.error) setErrors([result.error]);
        }
      }
      setDraft(next);
      return;
    }
    if (exerciseId) {
      const exercise = getExercise(exerciseId, state.customExercises ?? []);
      if (!exercise) return;
      const base: TemplateDraft = { ...emptyDraft(), name: exercise.name, mode: exercise.equipment === "dumbbell" ? "home" : resolveMode(state.settings, today).mode };
      setDraft(addExerciseToDraft(base, exercise, state.settings.goal, createId("row")).draft);
      return;
    }
    if (focus && isSessionFocus(focus)) {
      const workout = buildFocusPlan(state.settings, today, focus);
      setDraft(draftFromPlanned(workout.title.slice(0, 30), workout.mode, workout.dayType, workout.exercises, workout.exercises.map(() => createId("row"))));
      return;
    }
    if (fork === "today") {
      const plan = getDayPlan(state.settings, today, state.sessions);
      const workout = plan.kind === "train" ? plan : buildWorkout(state.settings, today, nextTrainDayType(today, state.settings.frequency));
      setDraft(draftFromPlanned(workout.title.slice(0, 30), workout.mode, workout.dayType, workout.exercises, workout.exercises.map(() => createId("row"))));
    }
  }, [params, state.customExercises, state.sessions, state.settings, state.templates]);

  function save() {
    if (!draft) return;
    const nextErrors = validateDraft(draft, customExercises);
    setErrors(nextErrors);
    if (nextErrors.length > 0) return;
    const existing = state.templates.find((template) => template.id === draft.id);
    dispatch({
      type: "save-template",
      template: draftToTemplate(draft, new Date().toISOString(), draft.id ?? createId("tpl"), existing?.createdAt),
    });
    setDraft(null);
    setErrors([]);
    router.replace("/plans");
  }

  function startTemplate(id: string) {
    if (state.active) return;
    const template = state.templates.find((item) => item.id === id);
    if (!template) return;
    const session = createActiveSession({
      id: createId("sess"),
      nowIso: new Date().toISOString(),
      date: formatLocalDate(new Date()),
      mode,
      goal: state.settings.goal,
      dayType: template.dayType,
      name: template.name,
      templateId: template.id,
      exercises: planFromTemplate(template),
      history: state.sessions,
      customExercises,
    });
    dispatch({ type: "start", session });
    router.push("/train");
  }

  function openCreate() {
    setDraft({ ...emptyDraft(), mode });
    setErrors([]);
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 pb-8 lg:max-w-5xl">
      <header className="plans-hero soft-card rounded-3xl px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-heading text-[1.85rem] font-semibold leading-none tracking-[-0.02em] sm:text-[2.1rem]">计划</h1>
            <p className="mt-2 text-[12px] text-muted-foreground">
              今天按{MODE_LABEL[mode]} · 模板独立保存
            </p>
          </div>
          <div className="flex items-end gap-3">
            <p className="text-right">
              <span className="font-digit text-2xl font-semibold tabular-nums text-primary">{visible.length}</span>
              <span className="ml-1 text-xs text-muted-foreground">个模板</span>
            </p>
            <button type="button" className="plans-primary-btn" onClick={openCreate}>
              <AddIcon className="size-3.5" />
              新建模板
            </button>
          </div>
        </div>
      </header>

      {draft ? (
        <section className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]" aria-labelledby="editor-title">
          <div className="plans-editor soft-card rounded-3xl px-4 py-5 sm:px-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 id="editor-title" className="font-heading text-xl font-semibold tracking-tight">
                  {draft.id ? "编辑模板" : "新模板"}
                </h2>
                <p className="mt-1 text-[12px] text-muted-foreground">未保存的修改不会保留</p>
              </div>
              <button
                type="button"
                className="text-[12px] text-muted-foreground transition-colors hover:text-foreground"
                onClick={() => { setDraft(null); setErrors([]); }}
              >
                关闭
              </button>
            </div>

            <label className="mt-4 block text-sm font-medium" htmlFor="template-name">模板名称</label>
            <Input
              id="template-name"
              className="mt-1.5 h-10 rounded-xl"
              maxLength={30}
              value={draft.name}
              placeholder="例如：居家推日"
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              aria-describedby="template-errors"
            />

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-sm font-medium">器械范围</p>
                <div className="plans-seg mt-1.5" role="radiogroup" aria-label="器械范围">
                  {([
                    ["any", "不限"],
                    ["home", "居家"],
                    ["travel", "出差"],
                  ] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={draft.mode === value}
                      data-active={draft.mode === value ? "true" : "false"}
                      className="plans-seg-item"
                      onClick={() => setDraft({ ...draft, mode: value })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="text-sm font-medium">训练日类型
                <select
                  className="plans-select mt-1.5"
                  value={draft.dayType}
                  onChange={(event) => setDraft({ ...draft, dayType: event.target.value as DayType })}
                >
                  {DAY_TYPES.map((dayType) => (
                    <option key={dayType} value={dayType}>{DAY_LABEL[dayType]}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-5 flex items-center gap-2">
              <h3 className="text-sm font-semibold">动作顺序</h3>
              <span className="font-digit text-xs tabular-nums text-muted-foreground">{draft.exercises.length}</span>
              <span className="h-px flex-1 bg-foreground/[0.06]" aria-hidden="true" />
              <span className="text-[11px] text-muted-foreground">拖动排序</span>
            </div>

            {draft.exercises.length === 0 ? (
              <div className="mt-3 rounded-2xl bg-secondary/40 px-4 py-8 text-center text-sm text-muted-foreground">
                还没有动作。从右侧加入，或从今日页带入。
              </div>
            ) : (
              <ol className="mt-3 space-y-2.5">
                {draft.exercises.map((item, index) => {
                  const exercise = getExercise(item.exerciseId, customExercises);
                  return (
                    <li
                      key={item.key}
                      draggable
                      onDragStart={() => setDragFrom(index)}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={() => {
                        if (dragFrom == null) return;
                        setDraft(reorderDraftExercise(draft, dragFrom, index));
                        setDragFrom(null);
                      }}
                      className="plans-row cursor-grab active:cursor-grabbing"
                    >
                      <div className="flex items-start gap-2.5">
                        <ExerciseThumb id={item.exerciseId} name={exercise?.name ?? item.exerciseId} size={40} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="truncate text-[14px] font-semibold leading-snug">
                              <span className="mr-1.5 text-muted-foreground/70" aria-hidden="true">⋮⋮</span>
                              {exercise?.name ?? "未知动作"}
                            </p>
                            <div className="flex shrink-0 gap-0.5">
                              <button
                                type="button"
                                className="plans-icon-btn"
                                title={`上移${exercise?.name ?? ""}`}
                                aria-label={`上移${exercise?.name ?? ""}`}
                                disabled={index === 0}
                                onClick={() => setDraft(moveDraftExercise(draft, index, -1))}
                              >
                                <MoveUpIcon className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                className="plans-icon-btn"
                                title={`下移${exercise?.name ?? ""}`}
                                aria-label={`下移${exercise?.name ?? ""}`}
                                disabled={index === draft.exercises.length - 1}
                                onClick={() => setDraft(moveDraftExercise(draft, index, 1))}
                              >
                                <MoveDownIcon className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                className="plans-icon-btn"
                                title={`移除${exercise?.name ?? "动作"}`}
                                aria-label={`移除${exercise?.name ?? "动作"}`}
                                onClick={() => setDraft(removeDraftExercise(draft, index))}
                              >
                                <RemoveIcon className="size-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                            <NumberField label="组数" value={item.sets} min={1} max={8} onChange={(sets) => setDraft(patchDraftExercise(draft, index, { sets }))} />
                            {exercise?.timed ? (
                              <NumberField label="秒" value={item.durationSec ?? 30} min={10} max={180} onChange={(durationSec) => setDraft(patchDraftExercise(draft, index, { durationSec, reps: undefined }))} />
                            ) : (
                              <NumberField label={exercise?.perSide ? "次/侧" : "次数"} value={item.reps ?? 10} min={1} max={40} onChange={(reps) => setDraft(patchDraftExercise(draft, index, { reps, durationSec: undefined }))} />
                            )}
                            <NumberField label="休息秒" value={item.restSec} min={15} max={180} onChange={(restSec) => setDraft(patchDraftExercise(draft, index, { restSec }))} />
                            {exercise?.equipment === "dumbbell" ? (
                              <NumberField label="公斤" value={item.weightKg ?? 0} min={0} max={50} step={0.5} onChange={(weightKg) => setDraft(patchDraftExercise(draft, index, { weightKg: weightKg === 0 ? undefined : weightKg }))} />
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}

            {errors.length > 0 ? (
              <ul id="template-errors" role="alert" className="mt-3 space-y-1 rounded-xl bg-destructive/8 px-3 py-2 text-xs text-destructive">
                {errors.map((error) => <li key={error}>{error}</li>)}
              </ul>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-2 border-t border-foreground/[0.06] pt-4">
              <Button type="button" className="h-10" onClick={save}><SaveIcon />保存模板</Button>
              <Button type="button" variant="outline" className="h-10" onClick={() => { setDraft(null); setErrors([]); }}>取消</Button>
            </div>
          </div>

          <div className="soft-card h-fit rounded-3xl p-3 sm:p-4">
            <p className="mb-2 px-1 text-sm font-semibold">从动作库加入</p>
            <ExercisePicker
              testId="template-picker"
              modeLimit={draft.mode === "travel" ? "travel" : "any"}
              customExercises={customExercises}
              addedIds={draft.exercises.map((item) => item.exerciseId)}
              onAdd={(exercise) => {
                const result = addExerciseToDraft(draft, exercise, state.settings.goal, createId("row"));
                setDraft(result.draft);
                setErrors(result.error ? [result.error] : []);
              }}
            />
          </div>
        </section>
      ) : (
        <section aria-labelledby="plans-list-title">
          <div className="mb-3 flex items-center gap-2 px-1">
            <h2 id="plans-list-title" className="font-heading text-sm font-semibold tracking-wide text-foreground/80">
              我的模板
            </h2>
            <span className="font-digit text-xs tabular-nums text-muted-foreground">{visible.length}</span>
            <span className="h-px flex-1 bg-foreground/[0.06]" aria-hidden="true" />
            <div className="plans-filter" role="group" aria-label="筛选模板">
              <button type="button" data-active={!showAll ? "true" : "false"} aria-pressed={!showAll} onClick={() => setShowAll(false)}>
                当前模式
              </button>
              <button type="button" data-active={showAll ? "true" : "false"} aria-pressed={showAll} onClick={() => setShowAll(true)}>
                全部
              </button>
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="soft-card rounded-3xl px-5 py-12 text-center">
              <p className="text-sm text-muted-foreground">
                {showAll || state.templates.length === 0
                  ? "还没有自定义模板"
                  : `没有适合${MODE_LABEL[mode]}的模板`}
              </p>
              <p className="mt-1 text-[12px] text-muted-foreground">可从今日建议复制，或新建后从动作库挑选</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button type="button" className="plans-primary-btn" onClick={openCreate}>
                  <AddIcon className="size-3.5" />
                  新建模板
                </button>
                {!showAll && state.templates.length > 0 ? (
                  <button type="button" className="text-sm text-primary hover:underline" onClick={() => setShowAll(true)}>
                    查看全部模板
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {visible.map((template) => {
                const names = template.exercises.map(
                  (item) => getExercise(item.exerciseId, customExercises)?.name ?? item.exerciseId,
                );
                const dumbbellWarn = mode === "travel" && templateUsesDumbbell(template, customExercises);
                return (
                  <li key={template.id} className="plans-card soft-card rounded-2xl p-4">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-[15px] font-semibold tracking-[-0.01em] sm:text-base">
                          {template.name}
                        </h3>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="plans-tag">
                            {template.mode === "any" ? (
                              "不限器械"
                            ) : (
                              <>
                                <ModeIcon mode={template.mode} className="size-3.5" />
                                {MODE_LABEL[template.mode]}
                              </>
                            )}
                          </span>
                          <span className="plans-tag">{DAY_LABEL[template.dayType]}</span>
                          <span className="plans-tag plans-tag-muted">
                            <span className="font-digit tabular-nums">{template.exercises.length}</span>
                            个动作
                          </span>
                          {dumbbellWarn ? (
                            <span className="plans-tag plans-tag-warn" title="出差版也能开始，但其中动作需要哑铃。">
                              <InfoIcon className="size-3.5" />
                              含哑铃
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-3 flex items-center gap-2">
                          <div className="flex -space-x-2">
                            {template.exercises.slice(0, 4).map((item) => (
                              <span key={item.instanceId} className="plans-thumb-wrap">
                                <ExerciseThumb
                                  id={item.exerciseId}
                                  name={getExercise(item.exerciseId, customExercises)?.name ?? item.exerciseId}
                                  size={34}
                                />
                              </span>
                            ))}
                          </div>
                          <p className="min-w-0 flex-1 truncate text-[12px] text-muted-foreground" title={names.join("、")}>
                            {names.join("、")}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <button
                          type="button"
                          className="plans-start-btn"
                          disabled={Boolean(state.active)}
                          onClick={() => startTemplate(template.id)}
                        >
                          <PlayIcon className="size-3.5" />
                          开始
                        </button>
                        <div className="flex gap-0.5">
                          <button
                            type="button"
                            className="plans-icon-btn"
                            aria-label={`编辑模板 ${template.name}`}
                            title={`编辑模板 ${template.name}`}
                            onClick={() => { setDraft(templateToDraft(template)); setErrors([]); }}
                          >
                            <EditIcon className="size-4" />
                          </button>
                          <button
                            type="button"
                            className="plans-icon-btn"
                            aria-label={`删除模板 ${template.name}`}
                            title={`删除模板 ${template.name}`}
                            onClick={() => setDeleteId(template.id)}
                          >
                            <TrashIcon className="size-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <AlertDialog open={Boolean(deleteId)} onOpenChange={(open) => { if (!open) setDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除这个模板？</AlertDialogTitle>
            <AlertDialogDescription>模板会从云端移除。已经完成的训练记录仍保留原来的动作名称。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { if (deleteId) dispatch({ type: "delete-template", id: deleteId }); setDeleteId(null); }}>删除模板</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function NumberField({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void }) {
  return (
    <label className="plans-num">
      <span>{label}</span>
      <input
        type="number"
        inputMode="decimal"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onChange(next);
        }}
      />
    </label>
  );
}
