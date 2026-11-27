import { FOCUS_LABEL, FOCUS_ORDER, type SessionFocus } from "@/lib/programs";
import type { CompletedSession } from "@/lib/types";

/** 从记录名称还原已选部位（与记一笔多选一致）。 */
export function focusesFromSession(session: CompletedSession): SessionFocus[] {
  if (session.dayType === "recovery" && session.name === "恢复活动") return [];
  const parts = session.name.split("、").map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) return [];
  const selected: SessionFocus[] = [];
  for (const part of parts) {
    const match = FOCUS_ORDER.find((focus) => FOCUS_LABEL[focus] === part);
    if (match) selected.push(match);
  }
  return FOCUS_ORDER.filter((focus) => selected.includes(focus));
}

/** 月历 / 本周条共用的部位图标名。 */
export function focusIconsForSessions(sessions: CompletedSession[]): string[] {
  const icons: string[] = [];
  for (const session of sessions) {
    if (session.dayType === "recovery" && focusesFromSession(session).length === 0) {
      if (!icons.includes("rest")) icons.push("rest");
      continue;
    }
    const focuses = focusesFromSession(session);
    if (focuses.length === 0 && session.name) {
      if (!icons.includes("sport")) icons.push("sport");
      continue;
    }
    for (const focus of focuses) {
      if (!icons.includes(focus)) icons.push(focus);
    }
  }
  return icons;
}

/** 绿阶按时长：短 ≤30 / 中 ≤60 / 长 ≤90 / 很长 >90；无时长不计热力。 */
export function durationHeat(minutes: number, count: number): number {
  if (count === 0 || minutes <= 0) return 0;
  if (minutes <= 30) return 1;
  if (minutes <= 60) return 2;
  if (minutes <= 90) return 3;
  return 4;
}

export function focusShortLabel(icon: string): string | null {
  if (icon === "rest") return "恢复";
  if (icon === "sport") return null;
  const label = FOCUS_LABEL[icon as SessionFocus];
  if (!label) return null;
  return label.replace(/^练/, "").replace(/^全身/, "");
}
