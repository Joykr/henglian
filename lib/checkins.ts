import { addDays, formatLocalDate, isValidDateString, parseLocalDate } from "@/lib/dates";
import type { SleepCheckIn } from "@/lib/types";

export const DEFAULT_SLEEP_TARGET = "23:00";

/** 解析 HH:mm，返回午夜起的分钟数；无效返回 null。 */
export function parseClock(value: string): number | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

/** 转成可跨午夜比较的分钟：中午之前的点视为次日凌晨，加 24 小时。 */
function comparableMinute(value: string): number {
  const minutes = parseClock(value) ?? 0;
  return minutes < 12 * 60 ? minutes + 24 * 60 : minutes;
}

/** 是否达标：入睡时间不晚于目标时间。 */
export function isOnTime(checkin: SleepCheckIn): boolean {
  return comparableMinute(checkin.bedtime) <= comparableMinute(checkin.target);
}

/** 某天是否达标。 */
export function isDayOnTime(checkins: SleepCheckIn[], date: string): boolean | null {
  const checkin = checkins.find((item) => item.date === date);
  return checkin ? isOnTime(checkin) : null;
}

export function validateCheckin(checkin: SleepCheckIn, today: string): string[] {
  const errors: string[] = [];
  if (!isValidDateString(checkin.date)) errors.push("日期格式应为 YYYY-MM-DD。");
  else if (checkin.date > today) errors.push("不能给未来的日期打卡。");
  if (parseClock(checkin.bedtime) === null) errors.push("入睡时间应为 HH:mm。");
  if (parseClock(checkin.target) === null) errors.push("目标时间应为 HH:mm。");
  if (typeof checkin.note !== "string" || checkin.note.length > 100) errors.push("备注请少于 100 字。");
  return [...new Set(errors)];
}

/** 连续达标天数：从今天往前数，今天没打卡时从昨天起算，遇到未达标或未打卡的日子停止。 */
export function sleepStreak(checkins: SleepCheckIn[], today: string): number {
  const byDate = new Map(checkins.map((item) => [item.date, item]));
  let cursor = parseLocalDate(today);
  if (!byDate.has(formatLocalDate(cursor))) cursor = addDays(cursor, -1);
  let streak = 0;
  while (true) {
    const checkin = byDate.get(formatLocalDate(cursor));
    if (!checkin || !isOnTime(checkin)) return streak;
    streak += 1;
    cursor = addDays(cursor, -1);
  }
}

/** 本月打卡次数与达标次数。 */
export function monthCheckinStats(checkins: SleepCheckIn[], year: number, monthIndex: number) {
  const key = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
  const inMonth = checkins.filter((item) => item.date.startsWith(key));
  return { count: inMonth.length, onTime: inMonth.filter(isOnTime).length };
}
