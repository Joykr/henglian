export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  if (totalMin < 1) return "不到 1 分钟";
  if (totalMin < 60) return `${totalMin} 分钟`;
  const hours = Math.floor(totalMin / 60);
  const minutes = totalMin % 60;
  return minutes ? `${hours} 小时 ${minutes} 分钟` : `${hours} 小时`;
}

/** 月历格子用的短时长，如 45′、1h20′。 */
export function formatCompactDuration(ms: number): string {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  if (totalMin < 1) return "<1′";
  if (totalMin < 60) return `${totalMin}′`;
  const hours = Math.floor(totalMin / 60);
  const minutes = totalMin % 60;
  return minutes ? `${hours}h${minutes}′` : `${hours}h`;
}

export function targetLabel(
  timed: boolean,
  perSide: boolean,
  targetReps?: number,
  targetSec?: number,
): string {
  const side = perSide ? " / 侧" : "";
  if (timed) return `${targetSec ?? 0} 秒${side}`;
  return `${targetReps ?? 0} 次${side}`;
}

export function createId(prefix: string): string {
  const uuid = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}_${uuid}`;
}

export function parseWeight(input: string): { ok: true; value?: number } | { ok: false; error: string } {
  const trimmed = input.trim();
  if (!trimmed) return { ok: true };
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return { ok: false, error: "重量请填写数字，最多两位小数。" };
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0 || value > 50) {
    return { ok: false, error: "单只哑铃请填写 0 到 50 公斤。" };
  }
  return { ok: true, value: Math.round(value * 100) / 100 };
}

export function parseCount(
  input: string,
  label: string,
  min: number,
  max: number,
): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = input.trim();
  if (!/^\d+$/.test(trimmed)) return { ok: false, error: `${label}请填写整数。` };
  const value = Number(trimmed);
  if (value < min || value > max) return { ok: false, error: `${label}请填写 ${min} 到 ${max}。` };
  return { ok: true, value };
}
