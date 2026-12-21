import { describe, expect, it } from "vitest";
import { isOnTime, parseClock, sleepStreak, validateCheckin } from "@/lib/checkins";
import { summarizeMonth } from "@/lib/calendar";
import { BODYWEIGHT_BACK_LIMIT, GOAL_SUMMARY } from "@/lib/copy";
import { datesInIsoWeek, formatLocalDate, isoWeekKey, monthGrid } from "@/lib/dates";
import { EXERCISES, getExercise } from "@/lib/exercises";
import { parseWeight } from "@/lib/format";
import { resolveMode } from "@/lib/mode";
import { existsSync } from "node:fs";
import { coachingIds, getCoaching } from "@/lib/coaching";
import { getMuscleTarget, muscleTargetIds, rolesIn } from "@/lib/muscle-targets";
import { allMedia } from "@/lib/exercise-media";
import { buildFocusPlan, buildWorkout, FOCUS_ORDER, getDayPlan, nextCycleType, recommendedWeek } from "@/lib/programs";
import { compliantWeekStreak, monthTotals, weekGoalProgress } from "@/lib/stats";
import { initialState, reconcileActive, reduce } from "@/lib/reducer";
import { buildSampleSessions } from "@/lib/sample";
import { addHistoryExercise, createActiveSession, elapsedMs, lastPerformance, lastWeight, planFromTemplate, progressionHint, replaceActiveExercise, toCompleted, validateCompletedEdit, withSessionClock } from "@/lib/session";
import { filterExercises } from "@/lib/body-part";
import { RECOVERY_KEY, loadState, saveState } from "@/lib/storage";
import { addExerciseToDraft, draftToTemplate, emptyDraft, moveDraftExercise, removeDraftExercise, reorderDraftExercise, validateDraft, type TemplateDraft } from "@/lib/templates";
import { SKINS, SKIN_ORDER, iconPath, isSkin, unloggedIcon } from "@/lib/skins";
import { parseBackup, stateToBackup } from "@/lib/transfer";
import { DEFAULT_DUMBBELL_KG, type Experience, type Goal, type Mode, type Settings } from "@/lib/types";

const TODAY = "2026-11-24";
const monday = new Date(2026, 10, 23);
const tuesday = new Date(2026, 10, 24);

function settings(patch: Partial<Settings> = {}): Settings {
  return { ...initialState().settings, ...patch };
}

function memoryStore() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe("模式切换", () => {
  it("单日优先于本周，本周优先于默认", () => {
    const current = settings({ mode: "home" });
    expect(resolveMode(current, tuesday)).toEqual({ mode: "home", source: "default" });
    let state = reduce(initialState(), { type: "set-week-mode", mode: "travel", today: TODAY }, "2026-11-24T00:00:00.000Z");
    expect(resolveMode(state.settings, tuesday).mode).toBe("travel");
    state = reduce(state, { type: "set-day-mode", mode: "home", today: TODAY }, "2026-11-24T00:00:00.000Z");
    expect(resolveMode(state.settings, tuesday)).toEqual({ mode: "home", source: "day" });
    expect(resolveMode(state.settings, new Date(2026, 10, 25)).mode).toBe("travel");
  });

  it("切换默认模式会取消本周临时安排，但保留历史、模板和进行中的训练", () => {
    const workout = buildWorkout(settings(), monday, "push");
    const active = createActiveSession({
      id: "live_1",
      nowIso: "2026-11-23T01:00:00.000Z",
      date: "2026-11-23",
      mode: "home",
      goal: "shape",
      dayType: "push",
      name: "推日",
      exercises: workout.exercises,
      history: [],
    });
    let state = reduce(initialState(), { type: "start", session: active }, "2026-11-23T01:00:00.000Z");
    state = reduce(state, { type: "set-day-mode", mode: "travel", today: "2026-11-16" }, "2026-11-23T01:00:00.000Z");
    state = reduce(state, { type: "set-week-mode", mode: "travel", today: TODAY }, "2026-11-23T01:00:01.000Z");
    state = reduce(state, { type: "save-template", template: templateStub() }, "2026-11-23T01:00:02.000Z");
    state = reduce(state, { type: "complete" }, "2026-11-23T01:20:00.000Z");
    state = reduce(state, { type: "set-default-mode", mode: "travel", today: TODAY }, "2026-11-24T01:00:00.000Z");
    expect(state.settings.mode).toBe("travel");
    expect(resolveMode(state.settings, tuesday).source).toBe("default");
    expect(state.settings.dayOverrides["2026-11-16"]).toBe("travel");
    expect(state.sessions).toHaveLength(1);
    expect(state.templates).toHaveLength(1);
    expect(state.active).toBeNull();
  });

  it("切换默认模式后今天及未来都不再有临时覆盖", () => {
    let state = reduce(initialState(), { type: "set-day-mode", mode: "travel", today: "2026-11-30" }, TODAY);
    state = reduce(state, { type: "set-week-mode", mode: "travel", today: "2026-12-07" }, TODAY);
    state = reduce(state, { type: "set-day-mode", mode: "travel", today: "2026-11-16" }, TODAY);
    state = reduce(state, { type: "set-default-mode", mode: "home", today: TODAY }, TODAY);
    expect(resolveMode(state.settings, new Date(2026, 10, 24)).mode).toBe("home");
    expect(resolveMode(state.settings, new Date(2026, 10, 30)).mode).toBe("home");
    expect(resolveMode(state.settings, new Date(2026, 11, 7)).mode).toBe("home");
    expect(state.settings.dayOverrides["2026-11-30"]).toBeUndefined();
    expect(Object.values(state.settings.weekOverrides)).toEqual([]);
    expect(state.settings.dayOverrides["2026-11-16"]).toBe("travel");
  });
});

describe("三分化建议", () => {
  it("没有历史时从推开始，完成推之后切换模式仍接拉", () => {
    const base = settings({ frequency: 3, mode: "home", goal: "muscle" });
    expect(getDayPlan(base, tuesday).dayType).toBe("push");
    expect(nextCycleType([])).toBe("push");
    const pushPlan = buildWorkout(base, monday, "push");
    const push = toCompleted(
      createActiveSession({
        id: "cycle_push",
        nowIso: "2026-11-23T01:00:00.000Z",
        date: "2026-11-23",
        mode: "home",
        goal: "muscle",
        dayType: "push",
        name: "推",
        exercises: pushPlan.exercises.slice(0, 1),
        history: [],
      }),
      "2026-11-23T01:20:00.000Z",
    );
    expect(getDayPlan(base, tuesday, [push]).dayType).toBe("pull");
    const travel = getDayPlan({ ...base, mode: "travel" }, tuesday, [push]);
    expect(travel.dayType).toBe("pull");
    expect(travel.exercises.every((item) => getExercise(item.exerciseId)?.equipment === "bodyweight")).toBe(true);
    expect(weekGoalProgress([push], tuesday, 3)).toEqual({ done: 1, goal: 3 });
  });

  it("目标使用可调整的建议参数，减脂追加燃脂且不是硬性处方", () => {
    const muscle = buildWorkout(settings({ goal: "muscle", experience: "some", mode: "travel" }), monday, "push");
    const cut = buildWorkout(settings({ goal: "cut", experience: "some", mode: "travel" }), monday, "push");
    const shapeNew = buildWorkout(settings({ goal: "shape", experience: "new", mode: "home" }), monday, "push");
    expect(muscle.exercises[0]).toMatchObject({ sets: 4, reps: 10, restSec: 90 });
    expect(cut.exercises[0]).toMatchObject({ sets: 4, reps: 16, restSec: 45 });
    expect(cut.exercises.at(-1)?.exerciseId).toBe("bw-march");
    expect(cut.exercises.at(-1)?.durationSec).toBe(480);
    expect(shapeNew.exercises[0].sets).toBe(3);
    expect(shapeNew.exercises[0].reps).toBe(12);
    expect(muscle.notes.join("")).toContain("不是对所有人的硬性处方");
    expect(cut.notes.join("")).toContain("可以删除");
    expect(GOAL_SUMMARY.cut).toContain("不会只减");
    expect(GOAL_SUMMARY.shape).toContain("不会让那里的脂肪单独消失");
  });

  it("出差版只有徒手，拉日写明背部限制，动作名不包含危险悬挂", () => {
    const modes: Mode[] = ["travel", "home"];
    const goals: Goal[] = ["muscle", "shape", "cut"];
    const experiences: Experience[] = ["new", "some", "regular"];
    for (const mode of modes) {
      for (const goal of goals) {
        for (const experience of experiences) {
          for (const dayType of ["push", "pull", "legs", "core", "recovery"] as const) {
            const plan = buildWorkout(settings({ mode, goal, experience }), monday, dayType);
            for (const item of plan.exercises) {
              const exercise = getExercise(item.exerciseId);
              expect(exercise, item.exerciseId).toBeTruthy();
              if (mode === "travel") expect(exercise?.equipment).toBe("bodyweight");
            }
          }
        }
      }
    }
    const pull = buildWorkout(settings({ mode: "travel" }), monday, "pull");
    expect(pull.notes.some((note) => note.includes("徒手") && note.includes("不把这些动作放进默认"))).toBe(true);
    expect(pull.notes.join("\n")).toContain(BODYWEIGHT_BACK_LIMIT.slice(0, 12));
    for (const exercise of EXERCISES) {
      expect(exercise.name).not.toMatch(/门框|桌沿|引体|倒挂|椅背/);
      expect(exercise.howTo).not.toMatch(/门框|桌沿|倒挂|引体/);
      expect(exercise.cues.join("")).not.toMatch(/挂在门|用桌沿|引体向上/);
    }
    expect(EXERCISES.filter((exercise) => exercise.category === "back" && exercise.equipment === "bodyweight").length).toBeGreaterThan(3);
    expect(EXERCISES.length).toBeGreaterThanOrEqual(35);
    expect(coachingIds().sort()).toEqual(EXERCISES.map((exercise) => exercise.id).sort());
    for (const exercise of EXERCISES) {
      expect(exercise.cues.length).toBeGreaterThanOrEqual(2);
      expect(exercise.mistakes.length).toBeGreaterThanOrEqual(2);
    }
    expect(EXERCISES.some((exercise) => exercise.name.includes("门框") || exercise.name.includes("毛巾引体"))).toBe(false);
    expect(BODYWEIGHT_BACK_LIMIT).toContain("毛巾引体");
    expect(BODYWEIGHT_BACK_LIMIT).toContain("不把这些动作放进默认");
  });

  it("按当前模式生成一周安排，点任一部位都会换成该部位的经典动作", () => {
    const home = settings({ mode: "home", frequency: 3, goal: "shape", experience: "some" });
    const week = recommendedWeek(home, tuesday);
    expect(week.map((day) => day.label)).toEqual(["推", "恢复", "拉", "恢复", "腿与核心", "恢复", "恢复"]);
    const travelGlutes = buildFocusPlan({ ...home, mode: "travel" }, tuesday, "glutes");
    const homeGlutes = buildFocusPlan(home, tuesday, "glutes");
    const homeChest = buildFocusPlan(home, tuesday, "chest");
    expect(travelGlutes.exercises.every((item) => getExercise(item.exerciseId)?.equipment === "bodyweight")).toBe(true);
    expect(travelGlutes.exercises.some((item) => item.exerciseId === "bw-glute-bridge")).toBe(true);
    expect(homeGlutes.exercises.some((item) => item.exerciseId === "db-hip-thrust")).toBe(true);
    expect(homeChest.exercises[0].exerciseId).toBe("db-floor-press");
    expect(homeChest.title).toContain("练胸");
    expect(FOCUS_ORDER).toEqual(["chest", "back", "shoulders", "glutes", "legs", "arms", "core", "conditioning"]);
    for (const focus of FOCUS_ORDER) {
      for (const mode of ["home", "travel"] as const) {
        for (const experience of ["new", "some", "regular"] as const) {
          const plan = buildFocusPlan(settings({ mode, experience, goal: "shape" }), tuesday, focus);
          expect(plan.exercises.length).toBeGreaterThanOrEqual(4);
          expect(plan.exercises.length).toBeLessThanOrEqual(6);
          for (const item of plan.exercises) {
            const exercise = getExercise(item.exerciseId);
            expect(exercise).toBeTruthy();
            if (mode === "travel") expect(exercise?.equipment).toBe("bodyweight");
          }
        }
      }
    }
    const legs = buildFocusPlan(home, tuesday, "legs").exercises.map((item) => item.exerciseId);
    const glutes = buildFocusPlan(home, tuesday, "glutes").exercises.map((item) => item.exerciseId);
    expect(legs).not.toEqual(glutes);
    for (const media of allMedia()) {
      expect(existsSync(`public${media.kind === "original-svg" ? media.start : `/exercises/${media.exerciseId}/start.svg`}`)).toBe(true);
      expect(existsSync(`public/exercises/${media.exerciseId}/effort.svg`)).toBe(true);
      if (media.kind === "licensed-still") expect(existsSync(`public${media.still}`)).toBe(true);
      if (media.kind === "licensed-pair") {
        expect(existsSync(`public${media.start}`)).toBe(true);
        expect(existsSync(`public${media.effort}`)).toBe(true);
      }
    }
  });
});

describe("本周部位自定义", () => {
  it("可以按周设置练的部位或恢复，并保留默认推荐", () => {
    const weekKey = isoWeekKey(tuesday);
    let state = initialState("2026-11-24T00:00:00.000Z");
    state = reduce(state, { type: "set-week-focus", weekKey, weekday: 1, focus: "chest" }, "2026-11-24T00:00:01.000Z");
    state = reduce(state, { type: "set-week-focus", weekKey, weekday: 2, focus: "rest" }, "2026-11-24T00:00:02.000Z");
    state = reduce(state, { type: "set-week-focus", weekKey, weekday: 3, focus: "conditioning" }, "2026-11-24T00:00:03.000Z");
    expect(state.settings.weekFocus[weekKey]).toEqual({ "1": "chest", "2": "rest", "3": "conditioning" });
    const invalid = reduce(state, { type: "set-week-focus", weekKey: "bad-week", weekday: 1, focus: "chest" }, "2026-11-24T00:00:04.000Z");
    expect(invalid).toBe(state);
    const week = recommendedWeek(state.settings, tuesday);
    expect(week[0]).toMatchObject({ kind: "train", dayType: "custom", focus: "chest", label: "练胸" });
    expect(week[1]).toMatchObject({ kind: "rest", dayType: null, focus: null, label: "恢复" });
    expect(week[2]).toMatchObject({ kind: "train", dayType: "custom", focus: "conditioning", label: "全身燃脂" });
    expect(week[4]).toMatchObject({ focus: null, label: "恢复" });
    expect(week[5]).toMatchObject({ focus: null, label: "臀腿" });
    const single = reduce(state, { type: "set-week-focus", weekKey, weekday: 1, focus: null }, "2026-11-24T00:00:05.000Z");
    expect(single.settings.weekFocus[weekKey]?.["1"]).toBeUndefined();
    expect(recommendedWeek(single.settings, tuesday)[0]).toMatchObject({ focus: "back", label: "背" });
    const cleared = reduce(single, { type: "clear-week-focus", weekKey }, "2026-11-24T00:00:06.000Z");
    expect(cleared.settings.weekFocus[weekKey]).toBeUndefined();
    expect(recommendedWeek(cleared.settings, tuesday).map((day) => day.label)).toEqual(["背", "臀腿", "恢复", "胸 + 肩", "恢复", "臀腿", "恢复"]);
  });

  it("旧备份没有 weekFocus 时按空对象导入", () => {
    const state = initialState("2026-11-24T00:00:00.000Z");
    const backup = stateToBackup(state, "2026-11-24T00:00:01.000Z");
    const legacy = JSON.parse(JSON.stringify(backup)) as { settings: Record<string, unknown> };
    delete legacy.settings.weekFocus;
    const parsed = parseBackup(JSON.stringify(legacy));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.settings.weekFocus).toEqual({});
  });
});

describe("动作处方自定义", () => {
  const ID = "db-one-arm-row";

  it("按动作保存组数和单只重量，并带进计划与训练记录", () => {
    let state = initialState("2026-11-24T00:00:00.000Z");
    state = reduce(state, { type: "patch-exercise-pref", exerciseId: ID, patch: { sets: 6, weightKg: 7.5 } }, "2026-11-24T00:00:01.000Z");
    expect(state.settings.exercisePrefs[ID]).toEqual({ sets: 6, weightKg: 7.5 });
    const plan = buildFocusPlan(state.settings, tuesday, "back");
    const item = plan.exercises.find((entry) => entry.exerciseId === ID);
    expect(item).toMatchObject({ sets: 6, weightKg: 7.5 });
    const active = createActiveSession({
      id: "sess_pref",
      nowIso: "2026-11-24T01:00:00.000Z",
      date: TODAY,
      mode: "home",
      goal: "shape",
      dayType: "custom",
      name: "练背",
      exercises: plan.exercises,
      history: [],
    });
    const record = active.exercises.find((entry) => entry.exerciseId === ID);
    expect(record?.sets).toHaveLength(6);
    expect(record?.sets.every((set) => set.weightKg === 7.5)).toBe(true);
  });

  it("拒绝越界数值和徒手动作重量，清空单项与恢复推荐可用", () => {
    let state = reduce(initialState("2026-11-24T00:00:00.000Z"), { type: "patch-exercise-pref", exerciseId: ID, patch: { sets: 5, weightKg: 8 } }, "2026-11-24T00:00:01.000Z");
    expect(reduce(state, { type: "patch-exercise-pref", exerciseId: ID, patch: { sets: 9 } }, "2026-11-24T00:00:02.000Z")).toBe(state);
    expect(reduce(state, { type: "patch-exercise-pref", exerciseId: ID, patch: { weightKg: 51 } }, "2026-11-24T00:00:02.000Z")).toBe(state);
    expect(reduce(state, { type: "patch-exercise-pref", exerciseId: "bw-dead-bug", patch: { weightKg: 4 } }, "2026-11-24T00:00:02.000Z")).toBe(state);
    expect(reduce(state, { type: "patch-exercise-pref", exerciseId: "not-an-exercise", patch: { sets: 3 } }, "2026-11-24T00:00:02.000Z")).toBe(state);
    state = reduce(state, { type: "patch-exercise-pref", exerciseId: ID, patch: { weightKg: undefined } }, "2026-11-24T00:00:03.000Z");
    expect(state.settings.exercisePrefs[ID]).toEqual({ sets: 5 });
    const reset = reduce(state, { type: "reset-exercise-pref", exerciseId: ID }, "2026-11-24T00:00:04.000Z");
    expect(reset.settings.exercisePrefs[ID]).toBeUndefined();
    expect(buildFocusPlan(reset.settings, tuesday, "back").exercises.find((entry) => entry.exerciseId === ID)?.weightKg).toBeUndefined();
  });

  it("旧备份缺 exercisePrefs 按空对象导入，合法偏好可往返，非法偏好被拒绝", () => {
    const state = initialState("2026-11-24T00:00:00.000Z");
    const legacy = JSON.parse(JSON.stringify(stateToBackup(state, "2026-11-24T00:00:01.000Z"))) as { settings: Record<string, unknown> };
    delete legacy.settings.exercisePrefs;
    const parsed = parseBackup(JSON.stringify(legacy));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.settings.exercisePrefs).toEqual({});
    const withPref = stateToBackup(
      reduce(state, { type: "patch-exercise-pref", exerciseId: ID, patch: { sets: 5, weightKg: 6 } }, "2026-11-24T00:00:02.000Z"),
      "2026-11-24T00:00:03.000Z",
    );
    const roundTrip = parseBackup(JSON.stringify(withPref));
    expect(roundTrip.ok).toBe(true);
    if (!roundTrip.ok) return;
    expect(roundTrip.backup.settings.exercisePrefs[ID]).toEqual({ sets: 5, weightKg: 6 });
    const bad = JSON.parse(JSON.stringify(withPref)) as { settings: Record<string, unknown> };
    bad.settings.exercisePrefs = { [ID]: { sets: 99 } };
    expect(parseBackup(JSON.stringify(bad)).ok).toBe(false);
  });

  it("默认单只 3 kg 会随计划写进模板，模板计划也带回重量", () => {
    const state = initialState("2026-11-24T00:00:00.000Z");
    const plan = buildFocusPlan(state.settings, tuesday, "back");
    expect(getExercise(plan.exercises[0].exerciseId)?.equipment).toBe("dumbbell");
    const template = draftToTemplate({
      name: "练背",
      mode: "home",
      dayType: "custom",
      exercises: plan.exercises.map((item, index) => ({
        key: `row_${index + 1}`,
        exerciseId: item.exerciseId,
        sets: item.sets,
        reps: item.reps,
        durationSec: item.durationSec,
        restSec: item.restSec,
        weightKg: item.weightKg ?? DEFAULT_DUMBBELL_KG,
      })),
    }, "2026-11-24T00:00:02.000Z", "tpl_1");
    expect(template.exercises[0].weightKg).toBe(DEFAULT_DUMBBELL_KG);
    expect(planFromTemplate(template)[0].weightKg).toBe(DEFAULT_DUMBBELL_KG);
  });
});

describe("自定义模板", () => {
  it("可以加入、重排、删除，并拒绝重复、空名称和出差版哑铃", () => {
    let draft: TemplateDraft = { ...emptyDraft(), name: "客房推", mode: "travel" };
    const knee = getExercise("bw-pushup-knee");
    const press = getExercise("db-floor-press");
    expect(knee && press).toBeTruthy();
    const blocked = addExerciseToDraft(draft, press!, "shape", "row-db");
    expect(blocked.error).toContain("哑铃");
    draft = addExerciseToDraft(draft, knee!, "shape", "row-1").draft;
    const plank = getExercise("bw-plank")!;
    draft = addExerciseToDraft(draft, plank, "shape", "row-2").draft;
    const duplicate = addExerciseToDraft(draft, knee!, "shape", "row-3");
    expect(duplicate.error).toContain("已经在模板里");
    draft = reorderDraftExercise(draft, 1, 0);
    expect(draft.exercises.map((item) => item.exerciseId)).toEqual(["bw-plank", "bw-pushup-knee"]);
    draft = moveDraftExercise(draft, 1, -1);
    expect(draft.exercises.map((item) => item.exerciseId)).toEqual(["bw-pushup-knee", "bw-plank"]);
    draft = removeDraftExercise(draft, 0);
    expect(draft.exercises).toHaveLength(1);
    expect(validateDraft({ ...draft, name: "  " })).toContain("请填写模板名称。");
    expect(validateDraft(draft)).toEqual([]);
    const unnamed = reduce(initialState(), { type: "save-template", template: { ...templateStub(), name: "" } }, "2026-11-24T00:00:00.000Z");
    expect(unnamed.templates).toHaveLength(0);
  });
});

describe("训练记录", () => {
  it("暂停计时准确，完成只写一次，刷新后还能恢复", () => {
    const plan = buildWorkout(settings({ mode: "home", goal: "muscle" }), monday, "push");
    const active = createActiveSession({
      id: "sess_home",
      nowIso: "2026-11-23T01:00:00.000Z",
      date: "2026-11-23",
      mode: "home",
      goal: "muscle",
      dayType: "push",
      name: plan.title,
      exercises: plan.exercises,
      history: [],
    });
    let state = reduce(initialState(), { type: "start", session: active }, "2026-11-23T01:00:00.000Z");
    state = reduce(state, { type: "patch-set", exerciseIndex: 0, setIndex: 0, patch: { actualReps: 9, weightKg: 12.5, done: true } }, "2026-11-23T01:05:00.000Z");
    state = reduce(state, { type: "pause" }, "2026-11-23T01:06:00.000Z");
    expect(state.active?.status).toBe("paused");
    expect(elapsedMs(state.active!.segments, Date.parse("2026-11-23T01:30:00.000Z"), "paused")).toBe(6 * 60 * 1000);
    const store = memoryStore();
    saveState(state, store);
    const restored = loadState(store, "2026-11-23T01:06:05.000Z");
    expect(restored.state.active?.id).toBe("sess_home");
    expect(restored.state.active?.exercises[0].sets[0]).toMatchObject({ done: true, actualReps: 9, weightKg: 12.5 });
    let finished = reduce(restored.state, { type: "complete" }, "2026-11-23T01:10:00.000Z");
    finished = reduce(finished, { type: "complete" }, "2026-11-23T01:11:00.000Z");
    expect(finished.sessions).toHaveLength(1);
    expect(finished.active).toBeNull();
    expect(finished.sessions[0].isSample).toBe(false);
    expect(finished.sessions[0].exercises[0].sets[0].weightKg).toBe(12.5);
  });

  it("离开太久会在上次保存的时间暂停，而不是把离开的时间算进训练", () => {
    const plan = buildWorkout(settings(), monday, "push");
    const active = createActiveSession({
      id: "sess_gap",
      nowIso: "2026-11-23T01:00:00.000Z",
      date: "2026-11-23",
      mode: "home",
      goal: "shape",
      dayType: "push",
      name: "推",
      exercises: plan.exercises.slice(0, 1),
      history: [],
    });
    const state = reduce(initialState("2026-11-23T01:00:00.000Z"), { type: "start", session: active }, "2026-11-23T01:00:00.000Z");
    const reconciled = reconcileActive(state, "2026-11-23T03:00:00.000Z");
    expect(reconciled.active?.status).toBe("paused");
    expect(elapsedMs(reconciled.active!.segments, Date.parse("2026-11-23T03:00:00.000Z"), "paused")).toBe(0);
  });

  it("真实重量不会被示例记录覆盖", () => {
    let state = reduce(initialState(), { type: "load-sample", today: TODAY }, "2026-11-24T00:00:00.000Z");
    expect(lastWeight(state.sessions, "db-floor-press")).toBeUndefined();
    expect(progressionHint(state.sessions, "db-floor-press")).toBeNull();
    const completed = toCompleted(
      createActiveSession({
        id: "real_1",
        nowIso: "2026-11-24T02:00:00.000Z",
        date: TODAY,
        mode: "home",
        goal: "shape",
        dayType: "push",
        name: "真实推日",
        exercises: [{ exerciseId: "db-floor-press", sets: 1, reps: 8, restSec: 90, role: "main" }],
        history: [],
      }),
      "2026-11-24T02:20:00.000Z",
    );
    completed.exercises[0].sets[0].weightKg = 10;
    completed.exercises[0].sets[0].done = true;
    state = reduce(state, { type: "add-completed", session: completed, today: TODAY }, "2026-11-24T02:20:00.000Z");
    expect(lastWeight(state.sessions, "db-floor-press")).toBe(10);
    expect(lastPerformance(state.sessions, "db-floor-press").reps).toBe(8);
    state = reduce(state, { type: "clear-sample" }, "2026-11-24T02:21:00.000Z");
    expect(state.sessions).toHaveLength(1);
    expect(state.sessions[0].isSample).toBe(false);
  });

  it("不能把记录改到未来，重复补记不会产生第二条", () => {
    const session = buildSampleSessions(TODAY)[0];
    const real = { ...session, id: "real_backfill", isSample: false, notes: "" };
    let state = reduce(initialState(), { type: "add-completed", session: real, today: TODAY }, "2026-11-24T00:00:00.000Z");
    state = reduce(state, { type: "add-completed", session: real, today: TODAY }, "2026-11-24T00:00:01.000Z");
    expect(state.sessions).toHaveLength(1);
    const future = reduce(state, { type: "replace-session", session: { ...real, date: "2026-11-25" }, today: TODAY }, "2026-11-24T00:00:02.000Z");
    expect(future.sessions[0].date).toBe(real.date);
    const edited = reduce(state, { type: "replace-session", session: { ...real, date: "2026-11-20", notes: "改到实际日期" }, today: TODAY }, "2026-11-24T00:00:03.000Z");
    expect(edited.sessions[0].date).toBe("2026-11-20");
    const removed = reduce(edited, { type: "delete-session", id: "real_backfill" }, "2026-11-24T00:00:04.000Z");
    expect(removed.sessions).toHaveLength(0);
  });

  it("训练中只能换成同部位同器械，主记录损坏时用恢复副本", () => {
    const plan = buildWorkout(settings({ mode: "home" }), monday, "push");
    const active = createActiveSession({
      id: "swap_1",
      nowIso: "2026-11-24T01:00:00.000Z",
      date: TODAY,
      mode: "home",
      goal: "shape",
      dayType: "push",
      name: "推",
      exercises: plan.exercises.slice(0, 1),
      history: [],
    });
    let state = reduce(initialState(), { type: "start", session: active }, "2026-11-24T01:00:00.000Z");
    const blocked = replaceActiveExercise(state.active!, 0, "bw-pushup", []);
    expect(blocked).toBeNull();
    state = reduce(state, { type: "replace-exercise", exerciseIndex: 0, exerciseId: "db-floor-fly" }, "2026-11-24T01:01:00.000Z");
    expect(state.active?.exercises[0].exerciseId).toBe("db-floor-fly");
    const store = memoryStore();
    saveState(state, store);
    store.setItem("henglian.v1", "{");
    const restored = loadState(store, "2026-11-24T01:01:05.000Z");
    expect(restored.warning).toContain("自动恢复");
    expect(restored.state.active?.exercises[0].exerciseId).toBe("db-floor-fly");
    expect(store.getItem(RECOVERY_KEY)).toBeTruthy();
    const november = monthTotals(restored.state.sessions, 2026, 10);
    expect(november.count).toBe(0);
    expect(compliantWeekStreak([], tuesday, 3)).toBe(0);
  });
});

describe("月历和示例", () => {
  it("首次没有任何训练日，示例和真实记录分开计数", () => {
    expect(initialState().sessions).toHaveLength(0);
    const empty = summarizeMonth([], 2026, 10);
    expect(empty.every((day) => day.realCount === 0 && day.sampleCount === 0)).toBe(true);
    expect(monthGrid(2026, 10)[0]).toEqual({ date: "2026-10-26", inMonth: false });
    expect(monthGrid(2026, 10)[6]).toEqual({ date: "2026-11-01", inMonth: true });
    const samples = buildSampleSessions(TODAY);
    expect(samples.every((session) => session.isSample)).toBe(true);
    const summary = summarizeMonth(samples, 2026, 10);
    const marked = summary.filter((day) => day.sampleCount > 0);
    expect(marked.map((day) => day.date)).toEqual(["2026-11-18", "2026-11-20", "2026-11-22"]);
    expect(marked.every((day) => day.realCount === 0 && day.elapsedMs > 0 && day.summary.length > 0)).toBe(true);
  });

  it("本周范围从周一开始", () => {
    expect(datesInIsoWeek(tuesday)).toEqual([
      "2026-11-23",
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
      "2026-11-27",
      "2026-11-28",
      "2026-11-29",
    ]);
    expect(formatLocalDate(tuesday)).toBe(TODAY);
  });
});

describe("导入导出", () => {
  it("往返后数据一致，合并不覆盖已有记录，替换会整份覆盖", () => {
    let state = reduce(initialState(), { type: "load-sample", today: TODAY }, "2026-11-24T00:00:00.000Z");
    state = reduce(state, { type: "save-template", template: templateStub() }, "2026-11-24T00:00:01.000Z");
    const raw = JSON.stringify(stateToBackup(state, "2026-11-24T00:00:02.000Z"));
    const parsed = parseBackup(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const round = loadState(memoryFrom(raw), "2026-11-24T00:00:03.000Z");
    expect(round.state.sessions).toHaveLength(3);
    expect(round.state.templates).toHaveLength(1);
    const local = reduce(initialState(), { type: "patch-settings", goal: "cut" }, "2026-11-24T00:00:04.000Z");
    const merged = reduce(local, { type: "import-merge", backup: parsed.backup }, "2026-11-24T00:00:05.000Z");
    expect(merged.settings.goal).toBe("cut");
    expect(merged.sessions).toHaveLength(3);
    const again = reduce(merged, { type: "import-merge", backup: parsed.backup }, "2026-11-24T00:00:06.000Z");
    expect(again.sessions).toHaveLength(3);
    const replaced = reduce(local, { type: "import-replace", backup: parsed.backup }, "2026-11-24T00:00:07.000Z");
    expect(replaced.settings.goal).toBe("shape");
    expect(replaced.templates.map((template) => template.id)).toEqual(["tpl_push"]);
  });

  it("拒绝无效 JSON、错误类型、重复编号和未标明示例的记录", () => {
    expect(parseBackup("[]").ok).toBe(false);
    const broken = parseBackup("{");
    expect(broken.ok).toBe(false);
    if (!broken.ok) expect(broken.errors).toContain("文件不是有效的 JSON。");
    const badKind = parseBackup(JSON.stringify({ kind: "other", version: 1 }));
    expect(badKind.ok).toBe(false);
    if (!badKind.ok) expect(badKind.errors.join("")).toContain("不是衡练的备份");
    const state = reduce(initialState(), { type: "load-sample", today: TODAY }, "2026-11-24T00:00:00.000Z");
    const backup = stateToBackup(state, "2026-11-24T00:00:01.000Z");
    backup.sessions.push({ ...backup.sessions[0] });
    const duplicated = parseBackup(JSON.stringify(backup));
    expect(duplicated.ok).toBe(false);
    if (!duplicated.ok) expect(duplicated.errors.join("")).toContain("重复编号");
    const unlabeled = JSON.parse(JSON.stringify(stateToBackup(state, "2026-11-24T00:00:02.000Z"))) as { sessions: { isSample?: boolean }[] };
    delete unlabeled.sessions[0].isSample;
    const missingFlag = parseBackup(JSON.stringify(unlabeled));
    expect(missingFlag.ok).toBe(false);
    if (!missingFlag.ok) expect(missingFlag.errors.join("")).toContain("示例");
  });

  it("历史编辑校验时长、组和出差器械，且不改其他记录", () => {
    const session = buildSampleSessions(TODAY)[0];
    const real = { ...session, id: "edit_time", isSample: false };
    const other = { ...buildSampleSessions(TODAY)[1], id: "edit_other", isSample: false };
    let state = reduce(initialState(), { type: "add-completed", session: real, today: TODAY }, "2026-11-24T00:00:00.000Z");
    state = reduce(state, { type: "add-completed", session: other, today: TODAY }, "2026-11-24T00:00:00.000Z");
    const timed = withSessionClock(real, "minutes", "25");
    expect(timed.elapsedMs).toBe(25 * 60_000);
    expect(validateCompletedEdit({ ...timed, elapsedMs: 0 }, TODAY).join("")).toContain("时长");
    expect(validateCompletedEdit({ ...timed, exercises: [] }, TODAY)).toEqual([]);
    expect(validateCompletedEdit({ ...timed, exercises: [], name: "" }, TODAY).join("")).toContain("名称");
    const recovery = { ...timed, dayType: "recovery" as const, name: "恢复活动", exercises: [], elapsedMs: 0 };
    expect(validateCompletedEdit(recovery, TODAY)).toEqual([]);
    expect(validateCompletedEdit({ ...recovery, exercises: timed.exercises }, TODAY).join("")).toContain("恢复日");
    const travel = { ...timed, mode: "travel" as const };
    expect(validateCompletedEdit(travel, TODAY).join("")).toContain("哑铃");
    const saved = reduce(state, { type: "replace-session", session: timed, today: TODAY }, "2026-11-24T00:00:05.000Z");
    expect(saved.sessions.find((item) => item.id === "edit_time")?.elapsedMs).toBe(25 * 60_000);
    expect(saved.sessions.find((item) => item.id === "edit_other")).toEqual(other);
    const added = addHistoryExercise(timed, "bw-dead-bug", "ex_new");
    expect(added.error).toBeUndefined();
    expect(added.session.exercises.some((item) => item.exerciseId === "bw-dead-bug")).toBe(true);
  });

  it("动作筛选把臀和腿分开，出差清除后仍不含哑铃", () => {
    const glutes = filterExercises(EXERCISES, { query: "", part: "glutes", equipment: "all", modeLimit: "any" });
    const legs = filterExercises(EXERCISES, { query: "", part: "legs", equipment: "all", modeLimit: "any" });
    expect(glutes.some((item) => item.id === "bw-glute-bridge")).toBe(true);
    expect(glutes.some((item) => item.id === "db-goblet")).toBe(false);
    expect(legs.some((item) => item.id === "db-goblet")).toBe(true);
    expect(legs.some((item) => item.id === "bw-glute-bridge")).toBe(false);
    const travel = filterExercises(EXERCISES, { query: "卧推", part: "all", equipment: "all", modeLimit: "travel" });
    expect(travel.every((item) => item.equipment === "bodyweight")).toBe(true);
    expect(travel.some((item) => item.id === "db-floor-press")).toBe(false);
  });

  it("肌肉图按动作标在该有的一面", () => {
    expect(muscleTargetIds().sort()).toEqual(EXERCISES.map((exercise) => exercise.id).sort());
    const row = getMuscleTarget("db-bent-row");
    const oneArm = getMuscleTarget("db-one-arm-row");
    expect(row?.panels.every((panel) => panel.view === "back")).toBe(true);
    expect(oneArm?.panels.every((panel) => panel.view === "back")).toBe(true);
    expect(rolesIn(row!, "primary")).toContain("lat");
    expect(row?.panels.some((panel) => panel.marks["pec-major"])).toBe(false);
    expect(rolesIn(getMuscleTarget("db-lateral")!, "primary")).toContain("delt-mid");
    expect(rolesIn(getMuscleTarget("db-curl")!, "primary")).toContain("biceps");
    expect(rolesIn(getMuscleTarget("db-hammer")!, "primary")).toContain("brachialis");
    expect(rolesIn(getMuscleTarget("bw-glute-bridge")!, "primary")).toContain("glute-max");
    expect(rolesIn(getMuscleTarget("bw-squat")!, "primary")).toEqual(expect.arrayContaining(["quad", "glute-max"]));
    expect(getMuscleTarget("bw-squat")?.panels.map((panel) => panel.view).sort()).toEqual(["back", "front"]);
    const march = getMuscleTarget("bw-march");
    expect(rolesIn(march!, "primary")).toHaveLength(0);
    expect(rolesIn(march!, "team").length).toBeGreaterThan(2);
    expect(getMuscleTarget("bw-breathing")?.legend).toMatch(/膈肌/);
  });

  it("50 个动作都有各自的发力指导", () => {
    const guides = EXERCISES.map((exercise) => getCoaching(exercise.id));
    expect(guides.every(Boolean)).toBe(true);
    const drives = new Set(guides.map((guide) => guide?.drive));
    const feels = new Set(guides.map((guide) => guide?.feel));
    expect(drives.size).toBe(EXERCISES.length);
    expect(feels.size).toBe(EXERCISES.length);
    for (const guide of guides) {
      expect(guide?.start.length).toBeGreaterThan(6);
      expect(guide?.drive.length).toBeGreaterThan(6);
      expect(guide?.ease.length).toBeGreaterThan(6);
      expect(guide?.feel).not.toMatch(/泵感才有效|必须酸胀|酸痛代表安全/);
      expect(guide?.stop).toMatch(/刺痛|麻木|头晕|胸闷/);
    }
    expect(getCoaching("bw-march")?.kind).toBe("cardio");
    expect(getCoaching("bw-march")?.feel).toMatch(/呼吸/);
    expect(getCoaching("bw-plank")?.kind).toBe("hold");
    expect(getCoaching("bw-plank")?.feel).toMatch(/呼吸/);
    expect(getCoaching("bw-breathing")?.kind).toBe("breath");
    expect(getCoaching("bw-wall-sit")?.kind).toBe("hold");
    expect(getCoaching("bw-pushup")?.kind).toBe("strength");
    expect(getCoaching("bw-pushup")?.drive).not.toBe(getCoaching("db-floor-press")?.drive);
  });

  it("重量输入有明确范围", () => {
    expect(parseWeight("12.5")).toEqual({ ok: true, value: 12.5 });
    expect(parseWeight("")).toEqual({ ok: true });
    expect(parseWeight("80").ok).toBe(false);
    expect(parseWeight("两公斤").ok).toBe(false);
  });
});

describe("早睡打卡", () => {
  const checkin = (date: string, bedtime: string, target = "23:00") => ({ id: `slp_${date}`, date, bedtime, target, note: "", createdAt: "2026-11-24T00:00:00.000Z" });

  it("达标判定处理跨午夜，中午之前算次日凌晨", () => {
    expect(parseClock("23:00")).toBe(23 * 60);
    expect(parseClock("24:00")).toBeNull();
    expect(isOnTime(checkin("2026-11-24", "22:30"))).toBe(true);
    expect(isOnTime(checkin("2026-11-24", "23:30"))).toBe(false);
    expect(isOnTime(checkin("2026-11-24", "00:30"))).toBe(false);
    expect(isOnTime(checkin("2026-11-24", "22:59"))).toBe(true);
  });

  it("打卡同一天只留一条，未来日期被拒绝", () => {
    const base = initialState();
    const first = reduce(base, { type: "checkin-sleep", checkin: checkin(TODAY, "22:40"), today: TODAY }, "2026-11-24T00:00:00.000Z");
    expect(first.checkins).toHaveLength(1);
    const second = reduce(first, { type: "checkin-sleep", checkin: { ...checkin(TODAY, "23:40"), id: "slp_new" }, today: TODAY }, "2026-11-24T00:00:01.000Z");
    expect(second.checkins).toHaveLength(1);
    expect(second.checkins[0].bedtime).toBe("23:40");
    const future = reduce(base, { type: "checkin-sleep", checkin: checkin("2026-11-25", "22:00"), today: TODAY }, "2026-11-24T00:00:02.000Z");
    expect(future.checkins).toHaveLength(0);
    expect(validateCheckin(checkin("2026-11-25", "22:00"), TODAY).join("")).toContain("未来");
  });

  it("连续达标天数今天没打卡时从昨天起算，今天打卡未达标则中断", () => {
    const list = [checkin("2026-11-22", "22:30"), checkin("2026-11-23", "22:45")];
    expect(sleepStreak(list, TODAY)).toBe(2);
    const withToday = [checkin("2026-11-24", "22:50"), ...list];
    expect(sleepStreak(withToday, TODAY)).toBe(3);
    const lateToday = [checkin("2026-11-24", "23:30"), ...list];
    expect(sleepStreak(lateToday, TODAY)).toBe(0);
    const broken = [checkin("2026-11-23", "00:30"), checkin("2026-11-22", "22:30")];
    expect(sleepStreak(broken, TODAY)).toBe(0);
  });

  it("备份往返保留打卡，旧备份缺字段按空列表导入", () => {
    const state = reduce(initialState(), { type: "checkin-sleep", checkin: checkin(TODAY, "22:20"), today: TODAY }, "2026-11-24T00:00:00.000Z");
    const raw = JSON.stringify(stateToBackup(state, "2026-11-24T00:00:02.000Z"));
    const parsed = parseBackup(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.checkins).toHaveLength(1);
    expect(parsed.backup.settings.sleepTarget).toBe("23:00");
    const legacy = JSON.parse(raw) as { checkins?: unknown; settings: { sleepTarget?: string } };
    delete legacy.checkins;
    delete legacy.settings.sleepTarget;
    const old = parseBackup(JSON.stringify(legacy));
    expect(old.ok).toBe(true);
    if (!old.ok) return;
    expect(old.backup.checkins).toEqual([]);
    expect(old.backup.settings.sleepTarget).toBe("23:00");
  });
});

describe("外观主题", () => {
  it("三套主题都有展示信息与图标资源", () => {
    expect(SKIN_ORDER).toEqual(["sprout", "piggy", "obsidian"]);
    for (const skin of SKIN_ORDER) {
      expect(SKINS[skin].label).toBeTruthy();
      expect(existsSync(`public${iconPath("chest", skin)}`)).toBe(true);
      expect(existsSync(`public${unloggedIcon(skin)}`)).toBe(true);
    }
    expect(isSkin("obsidian")).toBe(true);
    expect(isSkin("unknown")).toBe(false);
  });

  it("备份中的曜石黑设置会被保留", () => {
    const now = "2026-11-24T00:00:00.000Z";
    const raw = JSON.stringify(stateToBackup(
      { ...initialState(), updatedAt: now, settings: settings({ skin: "obsidian" }) },
      now,
    ));
    const parsed = parseBackup(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.settings.skin).toBe("obsidian");
  });
});

function templateStub() {
  return {
    id: "tpl_push",
    name: "客房推",
    mode: "travel" as const,
    dayType: "push" as const,
    exercises: [{ instanceId: "row_1", exerciseId: "bw-pushup-knee", sets: 2, reps: 8, restSec: 75 }],
    createdAt: "2026-11-24T00:00:00.000Z",
    updatedAt: "2026-11-24T00:00:00.000Z",
  };
}

function memoryFrom(raw: string) {
  const store = memoryStore();
  store.setItem("henglian.v1", raw);
  return store;
}
