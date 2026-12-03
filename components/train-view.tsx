"use client";

import { AssistantMascot } from "@/components/assistant-mascot";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getCoaching } from "@/lib/coaching";
import { MODE_LABEL } from "@/lib/copy";
import { playSoftChime } from "@/lib/chime";
import { replacementExercises } from "@/lib/exercises";
import { bodyMetricAsOf, estimateSessionKcal, formatKcal } from "@/lib/calories";
import { formatClock } from "@/lib/format";
import { formatLocalDate } from "@/lib/dates";
import { countSets, elapsedMs } from "@/lib/session";
import { ExerciseDemo } from "@/components/exercise-demo";
import { ExerciseInfo } from "@/components/exercise-info";
import { MuscleMap } from "@/components/muscle-map";
import { InfoIcon, PauseIcon, PlayIcon, SaveIcon, SwapIcon } from "@/components/pictograms";
import { RepsIcon, RestIcon } from "@/components/marks";
import { ExercisePicker } from "@/components/exercise-picker";
import { useStore } from "@/components/store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";

export function TrainView() {
  const router = useRouter();
  const { state, dispatch } = useStore();
  const active = state.active;
  const customExercises = state.customExercises ?? [];
  const [now, setNow] = useState(() => Date.now());
  const [openId, setOpenId] = useState<string | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [notes, setNotes] = useState(active?.notes ?? "");
  const [restUntil, setRestUntil] = useState<number | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const lock = useRef(false);
  const chimed = useRef(false);

  useEffect(() => {
    if (active?.status !== "running" && !restUntil) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [active?.status, restUntil]);

  useEffect(() => { setNotes(active?.notes ?? ""); }, [active?.id, active?.notes]);

  useEffect(() => {
    if (!restUntil) {
      chimed.current = false;
      return;
    }
    if (restUntil - now <= 0 && !chimed.current) {
      chimed.current = true;
      playSoftChime();
    }
  }, [now, restUntil]);

  if (!active) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <AssistantMascot mood="idle" size={88} />
        <h1 className="mt-2 text-4xl tracking-tight">当前没有进行中的训练</h1>
        <p className="mt-3 text-sm text-muted-foreground">从今日建议开始。刷新后会尽量回到这次训练。</p>
        <Button type="button" className="mt-6 h-10" onClick={() => router.push("/")}>返回今日</Button>
      </div>
    );
  }

  const elapsed = elapsedMs(active.segments, now, active.status);
  const counts = countSets(active.exercises);
  const restLeft = restUntil ? Math.max(0, restUntil - now) : 0;
  const weightKg = bodyMetricAsOf(state.bodyMetrics ?? [], active.date || formatLocalDate(new Date()))?.weightKg
    ?? bodyMetricAsOf(state.bodyMetrics ?? [], formatLocalDate(new Date()))?.weightKg;
  const burn = estimateSessionKcal(
    { elapsedMs: elapsed, dayType: active.dayType, exercises: active.exercises },
    weightKg,
  );

  function finish() {
    if (lock.current || !state.active) return;
    lock.current = true;
    const date = state.active.date;
    dispatch({ type: "patch-notes", notes: notes.slice(0, 200) });
    dispatch({ type: "complete" });
    router.push(`/calendar?date=${date}`);
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <AssistantMascot mood={active.status === "paused" ? "comfort" : "cheer"} size={64} />
          <div>
          <p className="text-sm text-muted-foreground">{MODE_LABEL[active.mode]} · {active.status === "paused" ? "已暂停" : "进行中"}</p>
          <h1 className="mt-1 text-4xl tracking-tight">{active.name}</h1>
          </div>
        </div>
        <p className="font-heading text-5xl tabular-nums" aria-label={`已训练 ${formatClock(elapsed)}`}>{formatClock(elapsed)}</p>
      </header>
      <p className="text-sm text-muted-foreground">
        已完成 {counts.done}/{counts.total} 组
        {burn != null ? (
          <>
            <span className="mx-1.5 text-foreground/20">·</span>
            约消耗 <span className="font-digit tabular-nums text-foreground/80">{formatKcal(burn)}</span> kcal
          </>
        ) : null}
      </p>
      <div className="flex flex-wrap gap-2">
        {active.status === "running" ? (
          <Button type="button" variant="outline" size="icon" className="size-10" aria-label="暂停计时" title="暂停计时" onClick={() => dispatch({ type: "pause" })}><PauseIcon /></Button>
        ) : (
          <Button type="button" size="icon" className="size-10" aria-label="继续计时" title="继续计时" onClick={() => dispatch({ type: "resume" })}><PlayIcon /></Button>
        )}
        <Button type="button" className="h-10" onClick={() => setFinishOpen(true)}>完成训练</Button>
        <Button type="button" variant="ghost" className="h-10" onClick={() => setDiscardOpen(true)}>放弃</Button>
      </div>
      {restUntil ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary px-4 py-3" role="status" data-testid="rest-banner">
          <p className="text-sm">{restLeft > 0 ? `组间休息还剩 ${formatClock(restLeft)}` : "组间休息结束"}</p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="h-8" title="减 15 秒" onClick={() => setRestUntil((value) => (value ? value - 15000 : value))}>−15s</Button>
            <Button type="button" variant="outline" className="h-8" title="加 15 秒" onClick={() => setRestUntil((value) => (value ? value + 15000 : value))}>+15s</Button>
            <Button type="button" variant="outline" className="h-8" title="跳过休息" onClick={() => setRestUntil(null)}>跳过</Button>
          </div>
        </div>
      ) : null}
      {fieldError ? <p role="alert" className="text-sm text-destructive">{fieldError}</p> : null}
      <ol className="space-y-4">
        {active.exercises.map((exercise, exerciseIndex) => (
          <li key={exercise.instanceId} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
            <div className="flex items-start gap-4">
              <MuscleMap exerciseId={exercise.exerciseId} size={168} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="text-lg font-medium">{exercise.name}</h2>
                  <Button type="button" variant="outline" size="icon" className="size-8" aria-label={openId === exercise.instanceId ? "收起讲解" : "查看动作讲解"} title={openId === exercise.instanceId ? "收起讲解" : "查看动作讲解"} aria-expanded={openId === exercise.instanceId} onClick={() => setOpenId(openId === exercise.instanceId ? null : exercise.instanceId)}><InfoIcon /></Button>
                </div>
                <p className="mt-1 text-sm">{getCoaching(exercise.exerciseId)?.muscles}</p>
                <p className="line-clamp-2 text-sm text-muted-foreground">{getCoaching(exercise.exerciseId)?.drive}</p>
                <p className="mt-2 inline-flex items-center gap-1 text-xs text-muted-foreground" title={exercise.perSide ? "左右都做完算一组" : undefined}><RestIcon className="size-3.5" />{exercise.restSec}s{exercise.perSide ? " · 每侧" : ""}</p>
              </div>
            </div>
            <p className="note-caution mt-3 rounded-lg px-3 py-2 text-sm">{getCoaching(exercise.exerciseId)?.stop}</p>
            {openId === exercise.instanceId ? <div className="mt-3"><ExerciseDemo exerciseId={exercise.exerciseId} name={exercise.name} /><ExerciseInfo exerciseId={exercise.exerciseId} howTo={exercise.howTo} cues={exercise.cues} mistakes={exercise.mistakes} caution={exercise.caution} showStop={false} showMap={false} /></div> : null}
            <details className="mt-3">
              <summary className="inline-flex cursor-pointer items-center gap-1 text-sm"><SwapIcon className="size-4" />替换动作</summary>
              <div className="mt-2">
                <ExercisePicker
                  testId={`train-picker-${exerciseIndex}`}
                  modeLimit={active.mode === "travel" ? "travel" : "any"}
                  customExercises={customExercises}
                  addedIds={[exercise.exerciseId]}
                  eligible={(item) => replacementExercises(exercise.exerciseId, customExercises).some((candidate) => candidate.id === item.id)}
                  onAdd={(item) => dispatch({ type: "replace-exercise", exerciseIndex, exerciseId: item.id })}
                />
              </div>
            </details>
            <div className="mt-3 space-y-2">
              {exercise.sets.map((set, setIndex) => (
                <div key={set.id} className="grid items-end gap-2 rounded-xl bg-background p-2 sm:grid-cols-[auto_1fr_7rem_7rem]">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={set.done}
                      aria-label={`完成 ${exercise.name} 第 ${setIndex + 1} 组`}
                      onChange={(event) => {
                        dispatch({ type: "patch-set", exerciseIndex, setIndex, patch: { done: event.target.checked } });
                        if (event.target.checked) setRestUntil(Date.now() + exercise.restSec * 1000);
                      }}
                    />
                    第 {setIndex + 1} 组
                  </label>
                  <p className="inline-flex items-center gap-1 text-sm text-muted-foreground"><RepsIcon className="size-3.5" />{exercise.timed ? `${set.targetSec}s` : `${set.targetReps}次`}{exercise.perSide ? "/侧" : ""}</p>
                  {exercise.timed ? (
                    <label className="text-xs">实际秒
                      <input className="mt-1 h-9 w-full rounded-lg border px-2 text-sm" inputMode="numeric" aria-label={`${exercise.name} 第 ${setIndex + 1} 组实际秒数`} value={set.actualSec ?? ""} onChange={(event) => {
                        const raw = event.target.value.trim();
                        if (raw === "") {
                          dispatch({ type: "patch-set", exerciseIndex, setIndex, patch: { actualSec: undefined } });
                          return;
                        }
                        if (!/^\d+$/.test(raw) || Number(raw) > 600) { setFieldError("实际秒数请填写 0 到 600。"); return; }
                        setFieldError(undefined);
                        dispatch({ type: "patch-set", exerciseIndex, setIndex, patch: { actualSec: Number(raw) } });
                      }} />
                    </label>
                  ) : (
                    <label className="text-xs">实际次数
                      <input className="mt-1 h-9 w-full rounded-lg border px-2 text-sm" inputMode="numeric" aria-label={`${exercise.name} 第 ${setIndex + 1} 组实际次数`} value={set.actualReps ?? ""} onChange={(event) => {
                        const raw = event.target.value.trim();
                        if (raw === "") {
                          dispatch({ type: "patch-set", exerciseIndex, setIndex, patch: { actualReps: undefined } });
                          return;
                        }
                        if (!/^\d+$/.test(raw) || Number(raw) > 100) { setFieldError("实际次数请填写 0 到 100。"); return; }
                        setFieldError(undefined);
                        dispatch({ type: "patch-set", exerciseIndex, setIndex, patch: { actualReps: Number(raw) } });
                      }} />
                    </label>
                  )}
                  {exercise.equipment === "dumbbell" ? (
                    <label className="text-xs">单只公斤
                      <input className="mt-1 h-9 w-full rounded-lg border px-2 text-sm" inputMode="decimal" aria-label={`${exercise.name} 第 ${setIndex + 1} 组重量`} value={set.weightKg ?? ""} onChange={(event) => {
                        const raw = event.target.value.trim();
                        if (raw === "") {
                          dispatch({ type: "patch-set", exerciseIndex, setIndex, patch: { weightKg: undefined } });
                          return;
                        }
                        if (!/^\d+(\.\d{1,2})?$/.test(raw) || Number(raw) > 50) { setFieldError("单只哑铃请填写 0 到 50 公斤。"); return; }
                        setFieldError(undefined);
                        dispatch({ type: "patch-set", exerciseIndex, setIndex, patch: { weightKg: Number(raw) } });
                      }} />
                    </label>
                  ) : <span />}
                </div>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <Dialog open={finishOpen} onOpenChange={setFinishOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>保存这次训练</DialogTitle>
            <DialogDescription>同一场训练只会写入一条记录，未勾选的组记为未完成。</DialogDescription>
          </DialogHeader>
          <p className="text-sm">
            用时 {formatClock(elapsed)}，完成 {counts.done} / {counts.total} 组
            {burn != null ? <>，约消耗 <span className="font-digit tabular-nums">{formatKcal(burn)}</span> kcal</> : null}
            。
          </p>
          {burn == null && weightKg == null ? (
            <p className="text-sm text-muted-foreground">在「我的」记一体重后，可估算本次消耗。</p>
          ) : null}
          {counts.done === 0 ? <p className="text-sm text-destructive">未勾选任何组，保存后完成组数为 0。</p> : null}
          <label className="text-sm" htmlFor="finish-notes">备注
            <Textarea id="finish-notes" maxLength={200} value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-1" placeholder="可选，例如酒店房间较窄，弓步步幅减小" />
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setFinishOpen(false)}>返回</Button>
            <Button type="button" onClick={finish}><SaveIcon />确认保存</Button>
          </div>
        </DialogContent>
      </Dialog>
      <AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>放弃这次训练？</AlertDialogTitle>
            <AlertDialogDescription>放弃后，这次进行中的训练不会写入月历。已经保存过的历史不受影响。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>继续练</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { dispatch({ type: "discard-active" }); router.push("/"); }}>确认放弃</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
