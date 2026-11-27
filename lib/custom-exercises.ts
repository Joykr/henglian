import type { Category, Equipment, Exercise, Experience, MusclePart } from "@/lib/types";

export const MAX_CUSTOM_EXERCISES = 60;
export const CUSTOM_ID_PREFIX = "custom_";

export interface CustomExerciseInput {
  id?: string;
  name: string;
  part: MusclePart;
  equipment: Equipment;
  level: Experience;
  timed: boolean;
  perSide: boolean;
  howTo: string;
  cues: string[];
  mistakes: string[];
  caution?: string;
}

export function isCustomExerciseId(id: string): boolean {
  return id.startsWith(CUSTOM_ID_PREFIX);
}

export function newCustomExerciseId(): string {
  return `${CUSTOM_ID_PREFIX}${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function categoryFromPart(part: MusclePart): Category {
  return part === "glutes" ? "legs" : part;
}

export function emptyCustomInput(defaults?: Partial<CustomExerciseInput>): CustomExerciseInput {
  return {
    name: "",
    part: "chest",
    equipment: "bodyweight",
    level: "some",
    timed: false,
    perSide: false,
    howTo: "",
    cues: [],
    mistakes: [],
    caution: "",
    ...defaults,
  };
}

export function inputFromExercise(exercise: Exercise): CustomExerciseInput {
  const part = (exercise.parts?.[0] ?? (exercise.category === "legs" ? "legs" : exercise.category)) as MusclePart;
  return {
    id: exercise.id,
    name: exercise.name,
    part,
    equipment: exercise.equipment,
    level: exercise.level,
    timed: exercise.timed,
    perSide: exercise.perSide,
    howTo: exercise.howTo,
    cues: [...exercise.cues],
    mistakes: [...exercise.mistakes],
    caution: exercise.caution ?? "",
  };
}

export function validateCustomInput(input: CustomExerciseInput, existing: readonly Exercise[]): string[] {
  const errors: string[] = [];
  const name = input.name.trim();
  if (!name) errors.push("请填写动作名称。");
  if (name.length > 24) errors.push("动作名称请控制在 24 个字以内。");
  if (input.id && !isCustomExerciseId(input.id)) errors.push("只能编辑自己录入的动作。");
  if (!input.id && existing.length >= MAX_CUSTOM_EXERCISES) {
    errors.push(`最多录入 ${MAX_CUSTOM_EXERCISES} 个自定义动作。`);
  }
  const duplicate = existing.some(
    (item) => item.name.trim().toLowerCase() === name.toLowerCase() && item.id !== input.id,
  );
  if (name && duplicate) errors.push("已有同名自定义动作。");
  if (input.howTo.trim().length > 240) errors.push("做法说明请控制在 240 字以内。");
  if (input.cues.length > 6) errors.push("要点最多 6 条。");
  if (input.mistakes.length > 6) errors.push("常见错误最多 6 条。");
  if (input.cues.some((cue) => cue.length > 60)) errors.push("单条要点请控制在 60 字以内。");
  if (input.mistakes.some((item) => item.length > 60)) errors.push("单条常见错误请控制在 60 字以内。");
  if ((input.caution ?? "").trim().length > 80) errors.push("注意事项请控制在 80 字以内。");
  return errors;
}

export function buildCustomExercise(input: CustomExerciseInput): Exercise {
  const name = input.name.trim();
  const howTo = input.howTo.trim() || `${name}：按自己熟悉的幅度完成，动作可控即可。`;
  const cues = input.cues.map((item) => item.trim()).filter(Boolean);
  const mistakes = input.mistakes.map((item) => item.trim()).filter(Boolean);
  const caution = input.caution?.trim() || undefined;
  const part = input.part as MusclePart;
  return {
    id: input.id && isCustomExerciseId(input.id) ? input.id : newCustomExerciseId(),
    name,
    category: categoryFromPart(input.part),
    equipment: input.equipment,
    level: input.level,
    timed: input.timed,
    perSide: input.perSide,
    howTo,
    cues: cues.length > 0 ? cues : ["动作全程可控，不要借晃动发力"],
    mistakes: mistakes.length > 0 ? mistakes : ["幅度失控", "憋气硬顶"],
    caution,
    parts: [part],
    reps: { muscle: 10, shape: 12, cut: 15 },
    durationSec: { muscle: 30, shape: 35, cut: 40 },
  };
}

export function linesToList(text: string): string[] {
  return text
    .split(/\n|；|;|、/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 6);
}
