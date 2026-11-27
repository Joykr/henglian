export const ACCOUNT_CACHE_KEY = "henglian.account.v1";

export interface CachedAccount {
  email: string;
  userId: string;
  cachedAt: string;
}

export function readCachedAccount(): CachedAccount | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(ACCOUNT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedAccount>;
    if (!parsed.email || !parsed.userId) return null;
    return {
      email: parsed.email,
      userId: parsed.userId,
      cachedAt: parsed.cachedAt ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function writeCachedAccount(account: { email: string; userId: string }): void {
  if (typeof localStorage === "undefined") return;
  const payload: CachedAccount = {
    email: account.email,
    userId: account.userId,
    cachedAt: new Date().toISOString(),
  };
  localStorage.setItem(ACCOUNT_CACHE_KEY, JSON.stringify(payload));
}

export function clearCachedAccount(): void {
  if (typeof localStorage === "undefined") return;
  localStorage.removeItem(ACCOUNT_CACHE_KEY);
}
