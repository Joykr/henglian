import { addDays, datesInIsoWeek, formatLocalDate } from "@/lib/dates";
import type { CompletedSession, Frequency } from "@/lib/types";

function realTraining(sessions: CompletedSession[]): CompletedSession[] {
  return sessions.filter((session) => !session.isSample && session.dayType !== "recovery");
}

export function weekGoalProgress(sessions: CompletedSession[], today: Date, frequency: Frequency): { done: number; goal: number } {
  const days = new Set(realTraining(sessions).map((session) => session.date));
  const done = datesInIsoWeek(today).filter((date) => days.has(date)).length;
  return { done, goal: frequency };
}

export function monthTotals(sessions: CompletedSession[], year: number, monthIndex: number): { count: number; elapsedMs: number } {
  const prefix = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
  return realTraining(sessions)
    .filter((session) => session.date.startsWith(prefix))
    .reduce((total, session) => ({ count: total.count + 1, elapsedMs: total.elapsedMs + session.elapsedMs }), { count: 0, elapsedMs: 0 });
}

export function compliantWeekStreak(sessions: CompletedSession[], today: Date, frequency: Frequency): number {
  const days = new Set(realTraining(sessions).map((session) => session.date));
  const weekday = (today.getDay() + 6) % 7;
  let monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - weekday);
  const countWeek = (start: Date) => datesInIsoWeek(start).filter((date) => days.has(date)).length;
  let streak = 0;
  if (countWeek(monday) >= frequency) streak += 1;
  monday = addDays(monday, -7);
  while (countWeek(monday) >= frequency && streak < 104) {
    streak += 1;
    monday = addDays(monday, -7);
  }
  return streak;
}

export function formatLocalDateForStats(date: Date): string {
  return formatLocalDate(date);
}
