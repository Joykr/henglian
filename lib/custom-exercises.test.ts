import { describe, expect, it } from "vitest";
import {
  emptyCustomInput,
  isCustomExerciseId,
  validateCustomInput,
} from "@/lib/custom-exercises";
import { getExercise } from "@/lib/exercises";
import { initialState, reduce } from "@/lib/reducer";
import { parseBackup, stateToBackup } from "@/lib/transfer";

describe("自定义动作", () => {
  it("录入后可按 id 解析，并随备份往返", () => {
    const input = {
      ...emptyCustomInput({ name: "弹力带划船", part: "back", equipment: "bodyweight" }),
      howTo: "坐姿拉带至肋下",
      cues: ["肩胛后收"],
      mistakes: ["耸肩"],
    };
    expect(validateCustomInput(input, [])).toEqual([]);
    const state = reduce(initialState(), { type: "save-custom-exercise", input }, "2026-11-27T00:00:00.000Z");
    expect(state.customExercises).toHaveLength(1);
    const saved = state.customExercises[0];
    expect(isCustomExerciseId(saved.id)).toBe(true);
    expect(getExercise(saved.id, state.customExercises)?.name).toBe("弹力带划船");
    expect(saved.parts).toEqual(["back"]);

    const raw = JSON.stringify(stateToBackup(state, "2026-11-27T00:00:01.000Z"));
    const parsed = parseBackup(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.customExercises).toHaveLength(1);
    expect(parsed.backup.customExercises[0].name).toBe("弹力带划船");
  });

  it("模板占用时不能删除", () => {
    let state = reduce(
      initialState(),
      { type: "save-custom-exercise", input: emptyCustomInput({ name: "自重深蹲变式", part: "legs" }) },
      "2026-11-27T00:00:00.000Z",
    );
    const id = state.customExercises[0].id;
    state = reduce(state, {
      type: "save-template",
      template: {
        id: "tpl_custom",
        name: "自建模板",
        mode: "any",
        dayType: "custom",
        createdAt: "2026-11-27T00:00:00.000Z",
        updatedAt: "2026-11-27T00:00:00.000Z",
        exercises: [{ instanceId: "row1", exerciseId: id, sets: 3, reps: 12, restSec: 60 }],
      },
    }, "2026-11-27T00:00:01.000Z");
    const blocked = reduce(state, { type: "delete-custom-exercise", id }, "2026-11-27T00:00:02.000Z");
    expect(blocked.customExercises).toHaveLength(1);
  });

  it("旧备份没有 customExercises 仍可导入", () => {
    const state = initialState("2026-11-27T00:00:00.000Z");
    const backup = stateToBackup(state, "2026-11-27T00:00:01.000Z");
    const legacy = { ...backup } as unknown as Record<string, unknown>;
    delete legacy.customExercises;
    const parsed = parseBackup(JSON.stringify(legacy));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.customExercises).toEqual([]);
  });
});
