import { addDays, parseLocalDate } from "@/lib/dates";
import { exerciseRecord } from "@/lib/session";
import type { CompletedSession, DayType, ExerciseRecord, PlannedExercise } from "@/lib/types";

export function buildSampleSessions(today: string): CompletedSession[] {
  const base = parseLocalDate(today);
  return [
    sample({
      id: "sample_push",
      today: base,
      daysAgo: 6,
      dayType: "push",
      name: "示例 · 推日",
      minutes: 42,
      items: [
        ["db-floor-press", 3, 10, 90, 12],
        ["db-shoulder-press", 3, 8, 90, 8],
        ["db-lateral", 3, 12, 60, 4],
      ],
    }),
    sample({
      id: "sample_pull",
      today: base,
      daysAgo: 4,
      dayType: "pull",
      name: "示例 · 拉日",
      minutes: 40,
      items: [
        ["db-one-arm-row", 3, 10, 90, 14],
        ["db-rear-delt", 3, 12, 60, 4],
        ["db-curl", 3, 10, 60, 6],
      ],
    }),
    sample({
      id: "sample_legs",
      today: base,
      daysAgo: 2,
      dayType: "legs",
      name: "示例 · 腿与核心",
      minutes: 38,
      items: [
        ["db-goblet", 3, 10, 90, 16],
        ["db-rdl", 3, 8, 90, 14],
        ["bw-dead-bug", 3, 6, 45, 0],
      ],
    }),
  ];
}

function sample(input: {
  id: string;
  today: Date;
  daysAgo: number;
  dayType: DayType;
  name: string;
  minutes: number;
  items: [string, number, number, number, number][];
}): CompletedSession {
  const date = addDays(input.today, -input.daysAgo);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const dateKey = `${year}-${month}-${day}`;
  const startedAt = `${dateKey}T09:00:00`;
  const completed = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 9, input.minutes, 0);
  const exercises: ExerciseRecord[] = input.items.map(([exerciseId, sets, reps, restSec, weight], index) => {
    const planned: PlannedExercise = { exerciseId, sets, reps, restSec, role: "assist" };
    const record = exerciseRecord(exerciseId, planned, `${input.id}_${index + 1}`, { weightKg: weight || undefined });
    return {
      ...record,
      sets: record.sets.map((set) => ({
        ...set,
        done: true,
        weightKg: record.equipment === "dumbbell" ? weight : undefined,
      })),
    };
  });
  return {
    id: input.id,
    startedAt,
    completedAt: completed.toISOString(),
    elapsedMs: input.minutes * 60 * 1000,
    date: dateKey,
    mode: "home",
    goal: "shape",
    dayType: input.dayType,
    name: input.name,
    notes: "这是示例记录，用来熟悉月历，不是你的真实训练。",
    exercises,
    isSample: true,
  };
}
