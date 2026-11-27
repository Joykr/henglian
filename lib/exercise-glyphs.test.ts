import { describe, expect, it } from "vitest";
import { EXERCISES } from "@/lib/exercises";
import { EXERCISE_GLYPHS, glyphSignature } from "@/lib/exercise-glyphs";

describe("exercise glyphs", () => {
  it("gives every exercise its own pose", () => {
    const ids = EXERCISES.map((exercise) => exercise.id);
    expect(ids).toHaveLength(50);
    expect(ids.every((id) => EXERCISE_GLYPHS[id])).toBe(true);
    expect(new Set(ids.map(glyphSignature)).size).toBe(50);
  });
});
