import { searchText } from "@/lib/exercises";
import type { Equipment, Exercise } from "@/lib/types";

export type BodyPart = "chest" | "back" | "shoulders" | "glutes" | "legs" | "arms" | "core";

export const BODY_PARTS: BodyPart[] = ["chest", "back", "shoulders", "glutes", "legs", "arms", "core"];

export const BODY_PART_LABEL: Record<BodyPart, string> = {
  chest: "胸",
  back: "背",
  shoulders: "肩",
  glutes: "臀",
  legs: "腿",
  arms: "手臂",
  core: "核心",
};

const GLUTE_ONLY = new Set(["bw-glute-bridge", "bw-single-bridge", "bw-clamshell", "db-hip-thrust"]);
const GLUTE_AND_LEG = new Set(["bw-reverse-lunge", "bw-squat", "db-rdl", "db-lunge"]);

export function bodyPartsOf(exercise: Exercise): BodyPart[] {
  if (exercise.parts?.length) {
    return exercise.parts.filter((part): part is BodyPart => (BODY_PARTS as string[]).includes(part));
  }
  if (exercise.category !== "legs") return [exercise.category];
  if (GLUTE_ONLY.has(exercise.id)) return ["glutes"];
  if (GLUTE_AND_LEG.has(exercise.id)) return ["glutes", "legs"];
  return ["legs"];
}

export interface ExerciseQuery {
  query: string;
  part: BodyPart | "all";
  equipment: Equipment | "all";
  modeLimit: "travel" | "any";
}

export function filterExercises(exercises: Exercise[], query: ExerciseQuery): Exercise[] {
  const text = query.query.trim().toLowerCase();
  return exercises.filter((exercise) => {
    if (query.modeLimit === "travel" && exercise.equipment !== "bodyweight") return false;
    if (query.equipment !== "all" && exercise.equipment !== query.equipment) return false;
    if (query.part !== "all" && !bodyPartsOf(exercise).includes(query.part)) return false;
    if (text && !searchText(exercise).includes(text)) return false;
    return true;
  });
}
