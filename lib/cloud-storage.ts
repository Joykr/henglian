import { initialState, reconcileActive } from "@/lib/reducer";
import { createClient } from "@/lib/supabase/client";
import { backupToState, parseBackup, stateToBackup } from "@/lib/transfer";
import type { AppState, BackupFile } from "@/lib/types";

type LoadResult = { state: AppState; warning?: string };
type SaveResult = { ok: true } | { ok: false; error: string };

/** 以云端为准：登录后从 app_states 读整份备份；没有记录则从空白开始。 */
export async function loadCloudState(nowIso = new Date().toISOString()): Promise<LoadResult> {
  const supabase = createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { state: initialState(nowIso), warning: "尚未登录，无法读取云端训练记录。" };
  }

  const { data, error } = await supabase
    .from("app_states")
    .select("payload")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    return {
      state: initialState(nowIso),
      warning: `读取云端数据失败：${error.message}。请确认已在 Supabase 执行建表 SQL。`,
    };
  }

  if (!data?.payload) {
    return { state: initialState(nowIso) };
  }

  const raw = typeof data.payload === "string" ? data.payload : JSON.stringify(data.payload);
  const parsed = parseBackup(raw);
  if (!parsed.ok) {
    return {
      state: initialState(nowIso),
      warning: "云端备份格式无效，已从空白记录开始。请用「我的」页导入你导出的 JSON。",
    };
  }

  return { state: reconcileActive(backupToState(parsed.backup), nowIso) };
}

/** 把当前 AppState 整包 upsert 到云端。 */
export async function saveCloudState(state: AppState): Promise<SaveResult> {
  const supabase = createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { ok: false, error: "尚未登录，无法保存到云端。" };
  }

  const backup: BackupFile = stateToBackup(state, state.updatedAt);
  const { error } = await supabase.from("app_states").upsert(
    {
      user_id: user.id,
      payload: backup,
      updated_at: state.updatedAt,
    },
    { onConflict: "user_id" },
  );

  if (error) {
    return { ok: false, error: `保存到云端失败：${error.message}` };
  }
  return { ok: true };
}
