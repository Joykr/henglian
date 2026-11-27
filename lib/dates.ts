export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function isValidDateString(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const date = parseLocalDate(iso);
  return formatLocalDate(date) === iso;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function weekdayMon1(date: Date): number {
  return ((date.getDay() + 6) % 7) + 1;
}

export function isoWeekKey(date: Date): string {
  const thursday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayNum = (thursday.getDay() + 6) % 7;
  thursday.setDate(thursday.getDate() - dayNum + 3);
  const firstThursday = new Date(thursday.getFullYear(), 0, 4);
  const firstDayNum = (firstThursday.getDay() + 6) % 7;
  firstThursday.setDate(firstThursday.getDate() - firstDayNum + 3);
  const week =
    1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * 86400000));
  return `${thursday.getFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function datesInIsoWeek(date: Date): string[] {
  const dayNum = (date.getDay() + 6) % 7;
  const monday = addDays(new Date(date.getFullYear(), date.getMonth(), date.getDate()), -dayNum);
  return Array.from({ length: 7 }, (_, index) => formatLocalDate(addDays(monday, index)));
}

export function monthGrid(year: number, monthIndex: number): { date: string; inMonth: boolean }[] {
  const first = new Date(year, monthIndex, 1);
  const offset = (first.getDay() + 6) % 7;
  const start = addDays(first, -offset);
  return Array.from({ length: 42 }, (_, index) => {
    const date = addDays(start, index);
    return { date: formatLocalDate(date), inMonth: date.getMonth() === monthIndex };
  });
}

export function formatChineseDate(date: Date): string {
  const weeks = ["日", "一", "二", "三", "四", "五", "六"];
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 星期${weeks[date.getDay()]}`;
}

export function formatMonthTitle(date: Date): string {
  return `${date.getFullYear()}年${date.getMonth() + 1}月`;
}

export function shiftMonth(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + delta, 1);
}
