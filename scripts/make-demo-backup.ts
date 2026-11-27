import { writeFileSync } from "node:fs";
import { buildWorkout } from "../lib/programs";
import { initialState } from "../lib/reducer";
import { createActiveSession, toCompleted } from "../lib/session";
import { stateToBackup } from "../lib/transfer";
import type { CompletedSession, Settings } from "../lib/types";

const settings: Settings = { ...initialState().settings, goal: "shape", frequency: 3, mode: "home" };

function finish(date: string, mode: Settings["mode"], dayType: "push" | "pull" | "legs", minutes: number, note: string, weight: number): CompletedSession {
  const plan = buildWorkout({ ...settings, mode }, new Date(`${date}T12:00:00`), dayType);
  const strength = plan.exercises.filter((item) => item.exerciseId !== "bw-march").slice(0, 4);
  const active = createActiveSession({
    id: `demo_${date.replace(/-/g, "")}_${dayType}`,
    nowIso: `${date}T09:00:00`,
    date,
    mode,
    goal: "shape",
    dayType,
    name: plan.title,
    exercises: strength,
    history: [],
  });
  const session = toCompleted({ ...active, status: "paused", segments: [{ start: `${date}T09:00:00`, end: `${date}T09:${String(minutes).padStart(2, "0")}:00` }] }, `${date}T09:${String(minutes).padStart(2, "0")}:00`);
  session.elapsedMs = minutes * 60 * 1000;
  session.notes = note;
  session.isSample = false;
  for (const exercise of session.exercises) {
    for (const set of exercise.sets) {
      set.done = true;
      if (exercise.equipment === "dumbbell") set.weightKg = weight;
    }
  }
  return session;
}

const sessions = [
  finish("2026-11-18", "home", "push", 42, "居家哑铃推日，地板卧推 12 公斤。", 12),
  finish("2026-11-20", "travel", "pull", 36, "出差徒手拉日，只做肩胛控制，没有做门框或毛巾悬挂。", 0),
  finish("2026-11-22", "home", "legs", 45, "居家腿日，高脚杯深蹲 16 公斤。", 16),
];

const state = { ...initialState("2026-11-22T10:00:00.000Z"), settings, sessions };
const backup = stateToBackup(state, "2026-11-22T10:00:00.000Z");
writeFileSync(new URL("../tmp-demo-backup.json", import.meta.url), JSON.stringify(backup, null, 2));
console.log(`wrote ${sessions.length} sessions`);
