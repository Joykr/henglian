import { datesInIsoWeek, formatLocalDate, isoWeekKey, parseLocalDate } from "@/lib/dates";
import type { Mode, ModeSource, Settings } from "@/lib/types";

export function resolveMode(settings: Settings, date: Date): { mode: Mode; source: ModeSource } {
  const day = formatLocalDate(date);
  const dayMode = settings.dayOverrides[day];
  if (dayMode) return { mode: dayMode, source: "day" };
  const weekMode = settings.weekOverrides[isoWeekKey(date)];
  if (weekMode) return { mode: weekMode, source: "week" };
  return { mode: settings.mode, source: "default" };
}

function withoutDays(overrides: Record<string, Mode>, days: string[]): Record<string, Mode> {
  const next = { ...overrides };
  for (const day of days) delete next[day];
  return next;
}

/**
 * 切换默认模式后，今天及以后都按新模式走；今天之前的临时覆盖作为历史保留。
 * 日期键 YYYY-MM-DD 与周键 YYYY-Www 都可直接按字典序比较。
 */
export function setDefaultMode(settings: Settings, mode: Mode, today: Date): Settings {
  const todayKey = formatLocalDate(today);
  const thisWeek = isoWeekKey(today);
  const dayOverrides = Object.fromEntries(
    Object.entries(settings.dayOverrides).filter(([day]) => day < todayKey),
  );
  const weekOverrides = Object.fromEntries(
    Object.entries(settings.weekOverrides).filter(([week]) => week < thisWeek),
  );
  return { ...settings, mode, dayOverrides, weekOverrides };
}

export function setDayMode(settings: Settings, date: Date, mode: Mode): Settings {
  return {
    ...settings,
    dayOverrides: { ...settings.dayOverrides, [formatLocalDate(date)]: mode },
  };
}

export function setWeekMode(settings: Settings, date: Date, mode: Mode): Settings {
  return {
    ...settings,
    dayOverrides: withoutDays(settings.dayOverrides, datesInIsoWeek(date)),
    weekOverrides: { ...settings.weekOverrides, [isoWeekKey(date)]: mode },
  };
}

export function clearTemporaryMode(settings: Settings, date: Date): Settings {
  const weekOverrides = { ...settings.weekOverrides };
  delete weekOverrides[isoWeekKey(date)];
  return {
    ...settings,
    dayOverrides: withoutDays(settings.dayOverrides, datesInIsoWeek(date)),
    weekOverrides,
  };
}

export function modeSourceLabel(source: ModeSource): string {
  if (source === "day") return "仅今天的临时安排";
  if (source === "week") return "本周的临时安排";
  return "默认模式";
}

export function dateFromKey(iso: string): Date {
  return parseLocalDate(iso);
}
