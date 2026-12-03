import { getExercise } from "@/lib/exercises";
import { healthRangeOnDate } from "@/lib/health-ranges";
import type {
  ActiveSession,
  CompletedSession,
  DayType,
  Exercise,
  HealthRange,
  ExerciseRecord,
  Goal,
  Mode,
  PlannedExercise,
  SetRecord,
  Template,
} from "@/lib/types";

export function elapsedMs(
  segments: { start: string; end?: string }[],
  nowMs: number,
  status: "running" | "paused",
): number {
  return segments.reduce((total, segment, index) => {
    const start = Date.parse(segment.start);
    if (!Number.isFinite(start)) return total;
    const isLast = index === segments.length - 1;
    let end: number;
    if (segment.end) end = Date.parse(segment.end);
    else if (isLast && status === "running") end = nowMs;
    else return total;
    if (!Number.isFinite(end) || end < start) return total;
    return total + (end - start);
  }, 0);
}

export function pauseSession(active: ActiveSession, nowIso: string): ActiveSession {
  const segments = active.segments.map((segment, index) =>
    index === active.segments.length - 1 && !segment.end ? { ...segment, end: nowIso } : segment,
  );
  return { ...active, status: "paused", segments };
}

export function resumeSession(active: ActiveSession, nowIso: string): ActiveSession {
  if (active.status === "running") return active;
  return { ...active, status: "running", segments: [...active.segments, { start: nowIso }] };
}

export function countSets(exercises: { sets: { done: boolean }[] }[]): { done: number; total: number } {
  return exercises.reduce(
    (summary, exercise) => {
      for (const set of exercise.sets) {
        summary.total += 1;
        if (set.done) summary.done += 1;
      }
      return summary;
    },
    { done: 0, total: 0 },
  );
}

export function lastPerformance(sessions: CompletedSession[], exerciseId: string): { reps?: number; weightKg?: number } {
  const ordered = [...sessions]
    .filter((session) => !session.isSample)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  for (const session of ordered) {
    const exercise = session.exercises.find((item) => item.exerciseId === exerciseId);
    if (!exercise) continue;
    for (const set of [...exercise.sets].reverse()) {
      if (!set.done) continue;
      return {
        reps: set.actualReps,
        weightKg: set.weightKg != null && set.weightKg > 0 ? set.weightKg : undefined,
      };
    }
  }
  return {};
}

export function lastWeight(sessions: CompletedSession[], exerciseId: string): number | undefined {
  return lastPerformance(sessions, exerciseId).weightKg;
}

export function progressionHint(sessions: CompletedSession[], exerciseId: string): string | null {
  const matching = sessions
    .filter((session) => !session.isSample && session.exercises.some((exercise) => exercise.exerciseId === exerciseId))
    .sort((a, b) => a.completedAt.localeCompare(b.completedAt));
  const recent = matching.slice(-2);
  if (recent.length < 2) return null;
  const ready = recent.every((session) => {
    const exercise = session.exercises.find((item) => item.exerciseId === exerciseId);
    if (!exercise || exercise.sets.length === 0) return false;
    return exercise.sets.every((set) => set.done && meetsTarget(set));
  });
  if (!ready) return null;
  return "这个动作最近两次真实记录都完成了目标。下次只调整一项：居家可加约 0.5–2 公斤，或每次多 1–2 次；出差可多 1–2 次，或把放下的过程放慢。";
}

function meetsTarget(set: SetRecord): boolean {
  if (set.targetSec != null) return (set.actualSec ?? 0) >= set.targetSec;
  if (set.targetReps != null) return (set.actualReps ?? 0) >= set.targetReps;
  return set.done;
}

export function exerciseRecord(
  exerciseId: string,
  planned: PlannedExercise,
  instanceId: string,
  previous?: { reps?: number; weightKg?: number },
  custom: readonly Exercise[] = [],
): ExerciseRecord {
  const exercise = getExercise(exerciseId, custom);
  if (!exercise) throw new Error(`未知动作 ${exerciseId}`);
  const reps = exercise.timed ? undefined : previous?.reps ?? planned.reps;
  const sets: SetRecord[] = Array.from({ length: planned.sets }, (_, index) => ({
    id: `${instanceId}-s${index + 1}`,
    targetReps: exercise.timed ? undefined : planned.reps,
    targetSec: exercise.timed ? planned.durationSec : undefined,
    actualReps: reps,
    actualSec: exercise.timed ? planned.durationSec : undefined,
    weightKg: exercise.equipment === "dumbbell" ? planned.weightKg ?? previous?.weightKg : undefined,
    done: false,
  }));
  return {
    instanceId,
    exerciseId,
    name: exercise.name,
    category: exercise.category,
    equipment: exercise.equipment,
    howTo: exercise.howTo,
    cues: exercise.cues,
    mistakes: exercise.mistakes,
    caution: exercise.caution,
    timed: exercise.timed,
    perSide: exercise.perSide,
    restSec: planned.restSec,
    sets,
  };
}

export function createActiveSession(input: {
  id: string;
  nowIso: string;
  date: string;
  mode: Mode;
  goal: Goal;
  dayType: DayType;
  name: string;
  templateId?: string;
  exercises: PlannedExercise[];
  history: CompletedSession[];
  customExercises?: readonly Exercise[];
}): ActiveSession {
  const custom = input.customExercises ?? [];
  return {
    id: input.id,
    status: "running",
    segments: [{ start: input.nowIso }],
    startedAt: input.nowIso,
    date: input.date,
    mode: input.mode,
    goal: input.goal,
    dayType: input.dayType,
    name: input.name,
    templateId: input.templateId,
    notes: "",
    exercises: input.exercises.map((planned, index) =>
      exerciseRecord(
        planned.exerciseId,
        planned,
        `${input.id}_${index + 1}`,
        lastPerformance(input.history, planned.exerciseId),
        custom,
      ),
    ),
  };
}

export function replaceActiveExercise(
  active: ActiveSession,
  exerciseIndex: number,
  exerciseId: string,
  history: CompletedSession[],
  custom: readonly Exercise[] = [],
): ActiveSession | null {
  const current = active.exercises[exerciseIndex];
  const nextExercise = getExercise(exerciseId, custom);
  const previousExercise = getExercise(current?.exerciseId ?? "", custom);
  if (!current || !nextExercise || !previousExercise) return null;
  if (nextExercise.category !== previousExercise.category || nextExercise.equipment !== previousExercise.equipment) return null;
  const planned: PlannedExercise = {
    exerciseId,
    sets: current.sets.length,
    reps: current.sets[0]?.targetReps,
    durationSec: current.sets[0]?.targetSec,
    restSec: current.restSec,
    role: "assist",
  };
  const record = exerciseRecord(exerciseId, planned, current.instanceId, lastPerformance(history, exerciseId), custom);
  return { ...active, exercises: active.exercises.map((exercise, index) => (index === exerciseIndex ? record : exercise)) };
}

export function planFromTemplate(template: Template): PlannedExercise[] {
  return template.exercises.map((exercise) => ({
    exerciseId: exercise.exerciseId,
    sets: exercise.sets,
    reps: exercise.reps,
    durationSec: exercise.durationSec,
    restSec: exercise.restSec,
    weightKg: exercise.weightKg,
    role: "assist" as const,
  }));
}

export interface SetPatch {
  done?: boolean;
  actualReps?: number;
  actualSec?: number;
  weightKg?: number;
}

export function patchSet(active: ActiveSession, exerciseIndex: number, setIndex: number, patch: SetPatch): ActiveSession {
  return {
    ...active,
    exercises: active.exercises.map((exercise, index) => {
      if (index !== exerciseIndex) return exercise;
      return {
        ...exercise,
        sets: exercise.sets.map((set, innerIndex) => {
          if (innerIndex !== setIndex) return set;
          const next: SetRecord = { ...set };
          if ("done" in patch && patch.done !== undefined) next.done = patch.done;
          if ("actualReps" in patch) next.actualReps = patch.actualReps;
          if ("actualSec" in patch) next.actualSec = patch.actualSec;
          if ("weightKg" in patch) next.weightKg = patch.weightKg;
          if (patch.done === true) {
            if (next.actualReps == null && next.targetReps != null) next.actualReps = next.targetReps;
            if (next.actualSec == null && next.targetSec != null) next.actualSec = next.targetSec;
          }
          return next;
        }),
      };
    }),
  };
}

export function toCompleted(active: ActiveSession, nowIso: string): CompletedSession {
  const frozen = active.status === "running" ? pauseSession(active, nowIso) : active;
  return {
    id: active.id,
    startedAt: active.startedAt,
    completedAt: nowIso,
    elapsedMs: elapsedMs(frozen.segments, Date.parse(nowIso), "paused"),
    date: active.date,
    mode: active.mode,
    goal: active.goal,
    dayType: active.dayType,
    name: active.name,
    templateId: active.templateId,
    notes: active.notes,
    exercises: active.exercises,
    isSample: false,
  };
}

export function clockFromIso(value: string): string {
  const match = value.match(/T(\d{2}):(\d{2})/);
  const date = new Date(value);
  if (!Number.isNaN(date.getTime()) && value.endsWith("Z")) {
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  }
  return match ? `${match[1]}:${match[2]}` : "09:00";
}

export function localDateTime(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  if (hour > 23 || minute > 59) return null;
  const result = new Date(year, month - 1, day, hour, minute, 0, 0);
  return Number.isNaN(result.getTime()) ? null : result;
}

export function withSessionClock(session: CompletedSession, which: "start" | "end" | "minutes", raw: string): CompletedSession {
  const startTime = which === "start" ? raw : clockFromIso(session.startedAt);
  let endTime = which === "end" ? raw : clockFromIso(session.completedAt);
  if (which === "minutes") {
    const minutes = Number(raw);
    if (!Number.isInteger(minutes)) return session;
    const [hour, minute] = startTime.split(":").map(Number);
    const total = hour * 60 + minute + minutes;
    endTime = `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  }
  const started = localDateTime(session.date, startTime);
  const ended = localDateTime(session.date, endTime);
  if (!started || !ended) return session;
  return {
    ...session,
    startedAt: started.toISOString(),
    completedAt: ended.toISOString(),
    elapsedMs: ended.getTime() - started.getTime(),
  };
}

export function addHistoryExercise(
  session: CompletedSession,
  exerciseId: string,
  instanceId: string,
  custom: readonly Exercise[] = [],
): { session: CompletedSession; error?: string } {
  const exercise = getExercise(exerciseId, custom);
  if (!exercise) return { session, error: "没有这个动作。" };
  if (session.mode === "travel" && exercise.equipment === "dumbbell") return { session, error: "出差记录不能加入哑铃动作。" };
  if (session.exercises.some((item) => item.exerciseId === exerciseId)) return { session, error: "这个动作已经在这条记录里。" };
  if (session.exercises.length >= 12) return { session, error: "一条记录最多 12 个动作。" };
  const record = exerciseRecord(exerciseId, {
    exerciseId,
    sets: 1,
    reps: exercise.timed ? undefined : exercise.reps.shape,
    durationSec: exercise.timed ? exercise.durationSec.shape : undefined,
    restSec: 60,
    role: "assist",
  }, instanceId, undefined, custom);
  record.sets = record.sets.map((set) => ({ ...set, done: false, actualReps: exercise.timed ? undefined : 0, actualSec: exercise.timed ? 0 : undefined }));
  return { session: { ...session, exercises: [...session.exercises, record] } };
}

export function removeHistoryExercise(session: CompletedSession, instanceId: string): CompletedSession {
  return { ...session, exercises: session.exercises.filter((exercise) => exercise.instanceId !== instanceId) };
}

export function addHistorySet(session: CompletedSession, instanceId: string, setId: string): CompletedSession {
  return {
    ...session,
    exercises: session.exercises.map((exercise) => {
      if (exercise.instanceId !== instanceId || exercise.sets.length >= 8) return exercise;
      const sample = exercise.sets[0];
      const set: SetRecord = {
        id: setId,
        targetReps: sample?.targetReps,
        targetSec: sample?.targetSec,
        actualReps: exercise.timed ? undefined : 0,
        actualSec: exercise.timed ? 0 : undefined,
        weightKg: exercise.equipment === "dumbbell" ? sample?.weightKg : undefined,
        done: false,
      };
      return { ...exercise, sets: [...exercise.sets, set] };
    }),
  };
}

export function removeHistorySet(session: CompletedSession, instanceId: string, setId: string): CompletedSession {
  return {
    ...session,
    exercises: session.exercises.map((exercise) => exercise.instanceId === instanceId
      ? { ...exercise, sets: exercise.sets.filter((set) => set.id !== setId) }
      : exercise),
  };
}

export function validateCompletedEdit(session: CompletedSession, today: string, healthRanges: readonly HealthRange[] = []): string[] {
  const errors: string[] = [];
  const isRecovery = session.dayType === "recovery";
  if (isRecovery && healthRangeOnDate(session.date, healthRanges, "acne")) {
    errors.push("长痘修养期间不记恢复日，请改成训练记录或换一天。");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(session.date)) errors.push("日期格式应为 YYYY-MM-DD。");
  else if (session.date > today) errors.push("不能把记录改到未来的日期。");
  if (session.notes.length > 200) errors.push("备注请少于 200 字。");
  if (!isRecovery) {
    if (!session.startedAt || !session.completedAt) errors.push("请填写开始和结束时间。");
    if (session.elapsedMs < 60_000 || session.elapsedMs > 360 * 60_000) errors.push("时长请在 1 到 360 分钟之间。");
  } else if (session.elapsedMs < 0 || session.elapsedMs > 360 * 60_000) {
    errors.push("恢复日时长无效。");
  }
  if (!session.name.trim()) errors.push("请填写名称或选择锻炼部位。");
  if (isRecovery && session.exercises.length > 0) errors.push("恢复日不必填写动作。");
  if (session.exercises.length > 12) errors.push("一条记录最多 12 个动作。");
  if ((session.photos?.length ?? 0) > 6) errors.push("一条记录最多 6 张图片。");
  if (session.exercises.some((exercise) => exercise.sets.length === 0)) errors.push("每个动作至少保留一组。");
  if (session.mode === "travel" && session.exercises.some((exercise) => exercise.equipment === "dumbbell")) errors.push("出差记录不能包含哑铃动作。");
  for (const exercise of session.exercises) {
    for (const set of exercise.sets) {
      if (set.actualReps != null && (!Number.isInteger(set.actualReps) || set.actualReps < 0 || set.actualReps > 100)) {
        errors.push(`${exercise.name}的实际次数请填写 0 到 100。`);
      }
      if (set.actualSec != null && (!Number.isInteger(set.actualSec) || set.actualSec < 0 || set.actualSec > 600)) {
        errors.push(`${exercise.name}的实际秒数请填写 0 到 600。`);
      }
      if (set.weightKg != null && (!Number.isFinite(set.weightKg) || set.weightKg < 0 || set.weightKg > 50)) {
        errors.push(`${exercise.name}的重量请填写 0 到 50 公斤。`);
      }
    }
  }
  return [...new Set(errors)];
}

export function sessionSummary(session: CompletedSession): string {
  const names = session.exercises.map((exercise) => exercise.name);
  if (names.length === 0) return session.name.trim() || "部位记录";
  const preview = names.slice(0, 3).join("、");
  return names.length > 3 ? `${preview} 等 ${names.length} 个动作` : preview;
}
