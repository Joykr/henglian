"use client";

import { useEffect, useRef, useState } from "react";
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
import type { DayType, Mode } from "@/lib/types";
import { ExercisePicker } from "@/components/exercise-picker";
import { ExerciseThumb, ModeIcon } from "@/components/marks";
import { useStore } from "@/components/store";
import { Button } from "@/components/ui/button";
import { AddIcon, EditIcon, InfoIcon, MoveDownIcon, MoveUpIcon, RemoveIcon, SaveIcon, TrashIcon } from "@/components/pictograms";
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
  const customExercises = state.customExercises ?? [];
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

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl tracking-tight">计划与模板</h1>
          <p className="mt-2 text-sm text-muted-foreground">模板独立保存，切换模式不丢失。</p>
        </div>
        <Button type="button" className="h-10" onClick={() => { setDraft({ ...emptyDraft(), mode }); setErrors([]); }}><AddIcon />新建模板</Button>
      </header>
      <p className="text-sm text-muted-foreground">今天按{MODE_LABEL[mode]}生成。</p>
      <section>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-heading text-2xl">我的模板</h2>
          <button type="button" className="text-sm underline" aria-pressed={showAll} onClick={() => setShowAll((value) => !value)}>{showAll ? "只看当前模式" : "显示全部计划"}</button>
        </div>
        {visible.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-card px-4 py-8 text-sm text-muted-foreground ring-1 ring-foreground/10">还没有自定义模板。可以从今日建议复制，或在下面从动作库挑选。</p>
        ) : (
          <ul className="mt-3 grid gap-3">
            {visible.map((template) => (
              <li key={template.id} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-medium">{template.name}</h3>
                    <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">{template.mode === "any" ? "不限器械" : <><ModeIcon mode={template.mode} className="size-3.5" />{MODE_LABEL[template.mode]}</>} · {DAY_LABEL[template.dayType]} · {template.exercises.length} 个动作</p>
                    {mode === "travel" && templateUsesDumbbell(template, customExercises) ? <p className="mt-2 inline-flex items-center gap-1 text-xs text-amber-900" title="出差版也能开始，但其中动作需要哑铃。"><InfoIcon className="size-3.5" />含哑铃动作</p> : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" className="h-9" disabled={Boolean(state.active)} onClick={() => startTemplate(template.id)}>开始</Button>
                    <Button type="button" variant="outline" size="icon" className="size-9" aria-label={`编辑模板 ${template.name}`} title={`编辑模板 ${template.name}`} onClick={() => { setDraft(templateToDraft(template)); setErrors([]); }}><EditIcon /></Button>
                    <Button type="button" variant="destructive" size="icon" className="size-9" aria-label={`删除模板 ${template.name}`} title={`删除模板 ${template.name}`} onClick={() => setDeleteId(template.id)}><TrashIcon /></Button>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <div className="flex -space-x-2">{template.exercises.slice(0, 4).map((item) => <ExerciseThumb key={item.instanceId} id={item.exerciseId} name={getExercise(item.exerciseId, customExercises)?.name ?? item.exerciseId} size={36} />)}</div>
                  <p className="line-clamp-1 text-sm text-muted-foreground" title={template.exercises.map((item) => getExercise(item.exerciseId, customExercises)?.name ?? item.exerciseId).join("、")}>{template.exercises.map((item) => getExercise(item.exerciseId, customExercises)?.name ?? item.exerciseId).join("、")}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {draft ? (
        <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-labelledby="editor-title">
          <div className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
            <h2 id="editor-title" className="font-heading text-2xl">{draft.id ? "编辑模板" : "新模板"}</h2>
            <p className="mt-1 text-xs text-muted-foreground">未保存的修改不会保留。</p>
            <label className="mt-4 block text-sm font-medium" htmlFor="template-name">模板名称</label>
            <Input id="template-name" className="mt-1 h-10" maxLength={30} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} aria-describedby="template-errors" />
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">器械范围
                <select className="mt-1 h-10 w-full rounded-lg border bg-background px-2" value={draft.mode} onChange={(event) => setDraft({ ...draft, mode: event.target.value as Mode | "any" })}>
                  <option value="any">不限</option>
                  <option value="home">居家版</option>
                  <option value="travel">出差版</option>
                </select>
              </label>
              <label className="text-sm font-medium">训练日类型
                <select className="mt-1 h-10 w-full rounded-lg border bg-background px-2" value={draft.dayType} onChange={(event) => setDraft({ ...draft, dayType: event.target.value as DayType })}>
                  {DAY_TYPES.map((dayType) => <option key={dayType} value={dayType}>{DAY_LABEL[dayType]}</option>)}
                </select>
              </label>
            </div>
            <p className="mt-3 text-xs text-muted-foreground" title="拖拽动作卡片，或用右侧箭头调整顺序。">拖动卡片排序</p>
            {draft.exercises.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">还没有动作。从右侧点「加入」，或从今日页点一个部位再来编排。</p> : (
              <ol className="mt-4 space-y-3">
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
                      className="cursor-grab rounded-xl bg-background p-3 ring-1 ring-foreground/10 active:cursor-grabbing"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-medium"><span className="mr-2 text-muted-foreground" aria-hidden="true">⋮⋮</span>{exercise?.name ?? "未知动作"}</p>
                        <div className="flex gap-1">
                          <Button type="button" variant="outline" size="icon" className="size-8" title={`上移${exercise?.name ?? ""}`} aria-label={`上移${exercise?.name ?? ""}`} disabled={index === 0} onClick={() => setDraft(moveDraftExercise(draft, index, -1))}><MoveUpIcon /></Button>
                          <Button type="button" variant="outline" size="icon" className="size-8" title={`下移${exercise?.name ?? ""}`} aria-label={`下移${exercise?.name ?? ""}`} disabled={index === draft.exercises.length - 1} onClick={() => setDraft(moveDraftExercise(draft, index, 1))}><MoveDownIcon /></Button>
                          <Button type="button" variant="ghost" size="icon" className="size-8" title={`移除${exercise?.name ?? "动作"}`} aria-label={`移除${exercise?.name ?? "动作"}`} onClick={() => setDraft(removeDraftExercise(draft, index))}><RemoveIcon /></Button>
                        </div>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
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
                    </li>
                  );
                })}
              </ol>
            )}
            {errors.length > 0 ? <ul id="template-errors" role="alert" className="mt-3 space-y-1 text-sm text-destructive">{errors.map((error) => <li key={error}>{error}</li>)}</ul> : null}
            <div className="mt-4 flex gap-2">
              <Button type="button" className="h-10" onClick={save}><SaveIcon />保存模板</Button>
              <Button type="button" variant="outline" className="h-10" onClick={() => { setDraft(null); setErrors([]); }}>取消</Button>
            </div>
          </div>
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
        </section>
      ) : null}
      <AlertDialog open={Boolean(deleteId)} onOpenChange={(open) => { if (!open) setDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除这个模板？</AlertDialogTitle>
            <AlertDialogDescription>模板会从这台浏览器移除。已经完成的训练记录仍保留原来的动作名称。</AlertDialogDescription>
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
  const id = `field-${label}-${min}-${max}`;
  return (
    <label className="text-xs text-muted-foreground" htmlFor={id}>{label}
      <input id={id} className="mt-1 h-9 w-full rounded-lg border bg-card px-2 text-sm text-foreground" type="number" inputMode="decimal" min={min} max={max} step={step} value={value} onChange={(event) => {
        const next = Number(event.target.value);
        if (Number.isFinite(next)) onChange(next);
      }} />
    </label>
  );
}
