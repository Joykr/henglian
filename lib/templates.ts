import { getExercise } from "@/lib/exercises";
import { prescribe } from "@/lib/programs";
import type { DayType, Exercise, Goal, Mode, PlannedExercise, Template, TemplateExercise } from "@/lib/types";

export interface DraftExercise {
  key: string;
  exerciseId: string;
  sets: number;
  reps?: number;
  durationSec?: number;
  restSec: number;
  weightKg?: number;
}

export interface TemplateDraft {
  id?: string;
  name: string;
  mode: Mode | "any";
  dayType: DayType;
  exercises: DraftExercise[];
}

export function emptyDraft(): TemplateDraft {
  return { name: "", mode: "any", dayType: "custom", exercises: [] };
}

export function draftFromPlanned(
  name: string,
  mode: Mode,
  dayType: DayType,
  exercises: PlannedExercise[],
  keys: string[],
): TemplateDraft {
  return {
    name,
    mode,
    dayType,
    exercises: exercises.map((exercise, index) => ({
      key: keys[index] ?? `row-${index + 1}`,
      exerciseId: exercise.exerciseId,
      sets: exercise.sets,
      reps: exercise.reps,
      durationSec: exercise.durationSec,
      restSec: exercise.restSec,
      weightKg: exercise.weightKg,
    })),
  };
}

export function addExerciseToDraft(
  draft: TemplateDraft,
  exercise: Exercise,
  goal: Goal,
  key: string,
): { draft: TemplateDraft; error?: string } {
  if (draft.exercises.some((item) => item.exerciseId === exercise.id)) {
    return { draft, error: "这个动作已经在模板里。可以增加组数，不必重复加入。" };
  }
  if (draft.exercises.length >= 12) {
    return { draft, error: "一个模板最多 12 个动作。" };
  }
  if (draft.mode === "travel" && exercise.equipment === "dumbbell") {
    return { draft, error: "出差版模板不能加入哑铃动作。可以改成居家版或不限器械。" };
  }
  const planned = prescribe(exercise.id, goal, "some", "assist", [exercise]);
  return {
    draft: {
      ...draft,
      exercises: [
        ...draft.exercises,
        {
          key,
          exerciseId: exercise.id,
          sets: planned.sets,
          reps: planned.reps,
          durationSec: planned.durationSec,
          restSec: planned.restSec,
        },
      ],
    },
  };
}

export function moveDraftExercise(draft: TemplateDraft, index: number, direction: -1 | 1): TemplateDraft {
  return reorderDraftExercise(draft, index, index + direction);
}

export function reorderDraftExercise(draft: TemplateDraft, from: number, to: number): TemplateDraft {
  if (from === to || from < 0 || to < 0 || from >= draft.exercises.length || to >= draft.exercises.length) return draft;
  const exercises = [...draft.exercises];
  const [item] = exercises.splice(from, 1);
  exercises.splice(to, 0, item);
  return { ...draft, exercises };
}

export function removeDraftExercise(draft: TemplateDraft, index: number): TemplateDraft {
  return { ...draft, exercises: draft.exercises.filter((_, itemIndex) => itemIndex !== index) };
}

export function patchDraftExercise(
  draft: TemplateDraft,
  index: number,
  patch: Partial<Omit<DraftExercise, "key" | "exerciseId">>,
): TemplateDraft {
  return {
    ...draft,
    exercises: draft.exercises.map((exercise, itemIndex) => (itemIndex === index ? { ...exercise, ...patch } : exercise)),
  };
}

export function validateDraft(draft: TemplateDraft, custom: readonly Exercise[] = []): string[] {
  const errors: string[] = [];
  const name = draft.name.trim();
  if (!name) errors.push("请填写模板名称。");
  if (name.length > 30) errors.push("模板名称请控制在 30 个字以内。");
  if (draft.exercises.length === 0) errors.push("请至少加入一个动作。");
  if (draft.exercises.length > 12) errors.push("一个模板最多 12 个动作。");
  const seen = new Set<string>();
  draft.exercises.forEach((item, index) => {
    const exercise = getExercise(item.exerciseId, custom);
    const label = exercise?.name ?? `第 ${index + 1} 个动作`;
    if (!exercise) errors.push(`${label}不在动作库中。`);
    if (seen.has(item.exerciseId)) errors.push(`${label}重复了。`);
    seen.add(item.exerciseId);
    if (!Number.isInteger(item.sets) || item.sets < 1 || item.sets > 8) errors.push(`${label}的组数请填写 1 到 8。`);
    if (!Number.isInteger(item.restSec) || item.restSec < 15 || item.restSec > 180) {
      errors.push(`${label}的休息请填写 15 到 180 秒。`);
    }
    if (exercise?.timed) {
      if (!item.durationSec || !Number.isInteger(item.durationSec) || item.durationSec < 10 || item.durationSec > 600) {
        errors.push(`${label}的时长请填写 10 到 600 秒。`);
      }
    } else if (!item.reps || !Number.isInteger(item.reps) || item.reps < 1 || item.reps > 40) {
      errors.push(`${label}的次数请填写 1 到 40。`);
    }
    if (item.weightKg != null && (!Number.isFinite(item.weightKg) || item.weightKg < 0 || item.weightKg > 50)) {
      errors.push(`${label}的重量请填写 0 到 50 公斤。`);
    }
    if (draft.mode === "travel" && exercise?.equipment === "dumbbell") {
      errors.push("出差版模板不能包含哑铃动作。");
    }
  });
  return [...new Set(errors)];
}

export function draftToTemplate(draft: TemplateDraft, nowIso: string, id: string, createdAt?: string): Template {
  const exercises: TemplateExercise[] = draft.exercises.map((exercise) => ({
    instanceId: exercise.key,
    exerciseId: exercise.exerciseId,
    sets: exercise.sets,
    reps: exercise.reps,
    durationSec: exercise.durationSec,
    restSec: exercise.restSec,
    weightKg: exercise.weightKg,
  }));
  return {
    id,
    name: draft.name.trim(),
    mode: draft.mode,
    dayType: draft.dayType,
    exercises,
    createdAt: createdAt ?? nowIso,
    updatedAt: nowIso,
  };
}

export function templateToDraft(template: Template): TemplateDraft {
  return {
    id: template.id,
    name: template.name,
    mode: template.mode,
    dayType: template.dayType,
    exercises: template.exercises.map((exercise) => ({
      key: exercise.instanceId,
      exerciseId: exercise.exerciseId,
      sets: exercise.sets,
      reps: exercise.reps,
      durationSec: exercise.durationSec,
      restSec: exercise.restSec,
      weightKg: exercise.weightKg,
    })),
  };
}

export function templateUsesDumbbell(
  template: { exercises: { exerciseId: string }[] },
  custom: readonly Exercise[] = [],
): boolean {
  return template.exercises.some((item) => getExercise(item.exerciseId, custom)?.equipment === "dumbbell");
}
