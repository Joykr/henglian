import { initialState, reconcileActive } from "@/lib/reducer";
import { backupToState, parseBackup, stateToBackup } from "@/lib/transfer";
import type { AppState } from "@/lib/types";

export const STORAGE_KEY = "henglian.v1";
export const RECOVERY_KEY = "henglian.v1.recovery";
export const CORRUPT_KEY = "henglian.v1.corrupt";

type Store = Pick<Storage, "getItem" | "setItem">;

export function loadState(storage?: Store, nowIso = new Date().toISOString()): { state: AppState; warning?: string } {
  const store = storage ?? browserStore();
  if (!store) {
    return { state: initialState(nowIso), warning: "当前环境没有可用的本地存储。你可以浏览内容，但刷新后不会留下记录。" };
  }
  try {
    const raw = store.getItem(STORAGE_KEY);
    const recovery = store.getItem(RECOVERY_KEY);
    if (!raw) {
      if (!recovery) return { state: initialState(nowIso) };
      const restored = parseBackup(recovery);
      if (!restored.ok) return { state: initialState(nowIso), warning: "没有读到主记录，自动恢复副本也无效。请改用你导出的 JSON。" };
      return {
        state: reconcileActive(backupToState(restored.backup), nowIso),
        warning: "主记录是空的，已尝试从本机自动恢复副本还原。这不能保证数据永不丢失。",
      };
    }
    const parsed = parseBackup(raw);
    if (!parsed.ok) {
      try {
        store.setItem(CORRUPT_KEY, raw.slice(0, 200_000));
      } catch {
        // 损坏副本写不进去时，仍然尝试恢复副本。
      }
      const restored = recovery ? parseBackup(recovery) : null;
      if (restored?.ok) {
        return {
          state: reconcileActive(backupToState(restored.backup), nowIso),
          warning: "主记录损坏，已从本机自动恢复副本还原。这不能保证永不丢失，请尽快导出 JSON。",
        };
      }
      return {
        state: initialState(nowIso),
        warning: "本机保存的数据无法读取，自动恢复副本也不可用。已从空白记录开始，损坏内容仍留在这台设备上。",
      };
    }
    return { state: reconcileActive(backupToState(parsed.backup), nowIso) };
  } catch {
    return {
      state: initialState(nowIso),
      warning: "当前浏览器无法读取本地数据。你可以先浏览动作，但刷新后可能留不下记录。",
    };
  }
}

export function saveState(state: AppState, storage?: Store): { ok: true } | { ok: false; error: string } {
  const store = storage ?? browserStore();
  if (!store) return { ok: false, error: "当前浏览器不能保存数据。" };
  try {
    const payload = JSON.stringify(stateToBackup(state, state.updatedAt));
    store.setItem(STORAGE_KEY, payload);
    store.setItem(RECOVERY_KEY, payload);
    return { ok: true };
  } catch {
    return { ok: false, error: "存储空间不足或浏览器禁止写入，刚才的修改可能没有保存。" };
  }
}

function browserStore(): Store | null {
  if (typeof localStorage === "undefined") return null;
  return localStorage;
}
