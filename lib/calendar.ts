import { monthGrid } from "@/lib/dates";
import { sessionSummary } from "@/lib/session";
import type { CompletedSession } from "@/lib/types";

export interface DaySummary {
  date: string;
  inMonth: boolean;
  sessions: CompletedSession[];
  realCount: number;
  sampleCount: number;
  elapsedMs: number;
  summary: string;
}

export function summarizeMonth(sessions: CompletedSession[], year: number, monthIndex: number): DaySummary[] {
  const grouped = new Map<string, CompletedSession[]>();
  for (const session of sessions) {
    const list = grouped.get(session.date) ?? [];
    list.push(session);
    grouped.set(session.date, list);
  }
  return monthGrid(year, monthIndex).map((cell) => {
    const daySessions = (grouped.get(cell.date) ?? []).slice().sort((a, b) => a.completedAt.localeCompare(b.completedAt));
    const names = daySessions.flatMap((session) => session.exercises.map((exercise) => exercise.name));
    const unique = [...new Set(names)];
    return {
      date: cell.date,
      inMonth: cell.inMonth,
      sessions: daySessions,
      realCount: daySessions.filter((session) => !session.isSample).length,
      sampleCount: daySessions.filter((session) => session.isSample).length,
      elapsedMs: daySessions.reduce((total, session) => total + session.elapsedMs, 0),
      summary: unique.length === 0 ? "" : unique.length > 2 ? `${unique.slice(0, 2).join("、")} 等` : unique.join("、"),
    };
  });
}

export function dayDetailLines(session: CompletedSession): string[] {
  return [sessionSummary(session), ...session.exercises.map((exercise) => `${exercise.name} ${exercise.sets.filter((set) => set.done).length}/${exercise.sets.length} 组`)];
}
