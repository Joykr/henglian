"use client";

import { MascotAvatar } from "@/components/assistant-mascot";
import { useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { BodyMetricsPanel } from "@/components/body-metrics-panel";
import { SettingsDialog } from "@/components/settings-dialog";
import { BackupIcon, EditIcon, SettingsIcon, SwapIcon, TrashIcon } from "@/components/pictograms";
import { ModeIcon } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useStore } from "@/components/store";
import { EXPERIENCE_LABEL, FREQUENCY_LABEL, GOAL_LABEL, MODE_LABEL, STORAGE_NOTICE } from "@/lib/copy";
import { formatLocalDate } from "@/lib/dates";
import { resolveMode } from "@/lib/mode";
import { parseBackup, stateToBackup, type ParseResult } from "@/lib/transfer";
import { SKINS, SKIN_ORDER } from "@/lib/skins";
import type { BackupFile, Skin } from "@/lib/types";

export function DataView() {
  const { user, signOut } = useAuth();
  const { state, dispatch } = useStore();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [backup, setBackup] = useState<BackupFile | null>(null);
  const [message, setMessage] = useState<string | undefined>();
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const settings = state.settings;
  const resolved = resolveMode(settings, new Date());
  const realCount = state.sessions.filter((session) => !session.isSample).length;
  const sampleCount = state.sessions.length - realCount;
  const customCount = state.customExercises?.length ?? 0;
  const email = user?.email ?? "未登录";
  const initial = (user?.email?.[0] ?? "衡").toUpperCase();

  function exportJson() {
    const file = stateToBackup(state, new Date().toISOString());
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `衡练备份-${formatLocalDate(new Date())}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage("已开始下载 JSON 备份。日常训练以云端为准，导出仅作额外备份。");
  }

  async function onFile(file: File | undefined) {
    setErrors([]);
    setBackup(null);
    setMessage(undefined);
    if (!file) return;
    if (file.size > 2_000_000) {
      setErrors(["文件超过 2MB，已拒绝导入。"]);
      return;
    }
    const text = await file.text();
    const parsed: ParseResult = parseBackup(text);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setBackup(parsed.backup);
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 pb-8">
      <header className="mine-hero soft-card rounded-3xl px-5 py-5 sm:px-6">
        <div className="flex items-start gap-4">
          <div
            aria-hidden="true"
            className={`mine-avatar relative size-14 shrink-0 rounded-2xl sm:size-16 ${state.active ? "mine-avatar-live" : ""}`}
          >
            <div className="size-full overflow-hidden rounded-2xl">
              <MascotAvatar active={Boolean(state.active)} />
            </div>
            <span className="mine-avatar-badge">{initial}</span>
          </div>
          <div className="min-w-0 flex-1 pt-0.5">
            <h1 className="font-heading text-[1.85rem] font-semibold leading-none tracking-[-0.02em] sm:text-[2.1rem]">我的</h1>
            <p className="mt-2 truncate text-[13px] text-muted-foreground" title={email}>{email}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="mine-chip">
                <ModeIcon mode={resolved.mode} colored className="h-4 w-5.5" />
                {MODE_LABEL[resolved.mode]}
              </span>
              <span className="mine-chip">
                <SettingsIcon className="size-3.5" />
                {GOAL_LABEL[settings.goal]}
              </span>
              {state.active ? <span className="mine-chip mine-chip-live">训练进行中</span> : null}
            </div>
          </div>
          <button
            type="button"
            className="mine-ghost-btn shrink-0"
            disabled={signingOut || !user}
            onClick={() => {
              setSigningOut(true);
              void signOut()
                .then(() => {
                  window.location.assign("/login");
                })
                .finally(() => setSigningOut(false));
            }}
          >
            {signingOut ? "退出中…" : "退出"}
          </button>
        </div>
      </header>

      <section className="mine-pref-card soft-card rounded-3xl px-5 py-3.5 sm:px-6" aria-labelledby="mine-pref-title">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="mine-pref-title" className="font-heading text-[15px] font-semibold tracking-tight">训练偏好</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground/80">只影响之后的建议</p>
          </div>
          <button type="button" className="mine-action-btn" onClick={() => setSettingsOpen(true)}>
            <EditIcon className="size-3.5" />
            修改
          </button>
        </div>
        <dl className="mine-pref-rail">
          <Preference label="目标" value={GOAL_LABEL[settings.goal]} />
          <Preference label="经验" value={EXPERIENCE_LABEL[settings.experience]} />
          <Preference label="每周" value={FREQUENCY_LABEL[settings.frequency]} />
          <Preference label="模式" value={MODE_LABEL[resolved.mode]} />
          <Preference label="早睡" value={settings.sleepTarget || "未设"} />
          <Preference label="起点" value={formatPrefStart(settings.trainingStartedOn)} digit />
        </dl>
      </section>

      <section className="soft-card rounded-3xl px-5 py-4 sm:px-6" aria-labelledby="mine-skin-title">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="mine-skin-title" className="font-heading text-[15px] font-semibold tracking-tight">外观主题</h2>
          <p className="text-[11px] text-muted-foreground/80">随时切换，数据不受影响</p>
        </div>
        <div className="mine-skin-grid mt-3.5" role="radiogroup" aria-label="外观主题">
          {SKIN_ORDER.map((skinId: Skin) => {
            const option = SKINS[skinId];
            const active = settings.skin === skinId;
            return (
              <label
                key={skinId}
                data-active={active ? "true" : "false"}
                className="mine-skin-option"
              >
                <input
                  className="sr-only"
                  type="radio"
                  name="skin"
                  value={skinId}
                  checked={active}
                  onChange={() => dispatch({ type: "patch-settings", skin: skinId })}
                />
                <span className="mine-skin-avatar">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={option.avatar} alt="" aria-hidden="true" />
                </span>
                <span className="mine-skin-text">
                  <span className="mine-skin-name">{option.label}</span>
                  <span className="mine-skin-sub">{option.subtitle}</span>
                </span>
                <span className="mine-skin-swatches" aria-hidden="true">
                  <i style={{ background: option.ink }} />
                  <i style={{ background: option.accent }} />
                  <i style={{ background: option.soft }} />
                </span>
                <span className="mine-skin-check" aria-hidden="true">✓</span>
              </label>
            );
          })}
        </div>
      </section>

      <BodyMetricsPanel />

      <section className="soft-card rounded-3xl px-5 py-5 sm:px-6" aria-labelledby="mine-stats-title">
        <h2 id="mine-stats-title" className="font-heading text-lg font-semibold tracking-tight">训练概览</h2>
        <div className="mine-stats mt-4" data-cols="3">
          <Stat n={realCount} label="已练" />
          <Stat n={customCount} label="自建动作" />
          <Stat n={state.checkins.length} label="早睡" />
        </div>
      </section>

      <details className="mine-panel soft-card rounded-3xl px-5 py-4 sm:px-6">
        <summary className="mine-summary">
          <span className="inline-flex items-center gap-2">
            <BackupIcon className="size-4 text-primary" />
            备份与导入
          </span>
        </summary>
        <div className="mt-3 space-y-4 border-t border-foreground/[0.06] pt-4">
          <p className="text-[12px] leading-relaxed text-muted-foreground">{STORAGE_NOTICE}</p>
          <div className="mine-tool-row">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">导出到本机</p>
              <p className="mt-0.5 text-[12px] text-muted-foreground">日常仍以云端为准，导出作额外备份</p>
            </div>
            <Button type="button" className="h-9 shrink-0" onClick={exportJson}>
              <BackupIcon />
              导出 JSON
            </Button>
          </div>
          <div>
            <p className="text-sm font-medium">从备份导入</p>
            <p className="mt-0.5 text-[12px] text-muted-foreground">合并不覆盖同编号；替换会覆盖云端当前数据</p>
            <label className="mine-file mt-3 block" htmlFor="backup-file">
              <span className="mine-file-btn">选择 JSON 文件</span>
              <input
                id="backup-file"
                className="sr-only"
                type="file"
                accept="application/json,.json"
                onChange={(event) => void onFile(event.target.files?.[0])}
              />
            </label>
            {errors.length > 0 ? (
              <ul role="alert" className="mt-3 space-y-1 text-xs text-destructive">
                {errors.map((error) => <li key={error}>{error}</li>)}
              </ul>
            ) : null}
            {backup ? (
              <div className="mine-backup-preview mt-3 space-y-3 rounded-2xl px-3.5 py-3">
                <p className="text-[13px]">
                  <span className="font-digit tabular-nums text-primary">{backup.templates.length}</span>
                  <span className="text-muted-foreground"> 模板 · </span>
                  <span className="font-digit tabular-nums text-primary">{backup.sessions.length}</span>
                  <span className="text-muted-foreground"> 记录</span>
                  {backup.sessions.some((session) => session.isSample) ? (
                    <span className="text-muted-foreground">（含示例 {backup.sessions.filter((session) => session.isSample).length}）</span>
                  ) : null}
                  {(backup.customExercises?.length ?? 0) > 0 ? (
                    <span className="text-muted-foreground"> · 自建 {backup.customExercises.length}</span>
                  ) : null}
                  {backup.active ? <span className="text-muted-foreground"> · 进行中</span> : null}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    className="h-9"
                    onClick={() => {
                      dispatch({ type: "import-merge", backup });
                      setMessage("已合并。编号相同的记录没有重复写入。");
                      setBackup(null);
                    }}
                  >
                    合并
                  </Button>
                  <Button type="button" variant="destructive" className="h-9" onClick={() => setReplaceOpen(true)}>
                    <SwapIcon />
                    替换云端
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
          {message ? <p className="text-[12px] text-primary" role="status">{message}</p> : null}
        </div>
      </details>

      <details className="mine-panel soft-card rounded-3xl px-5 py-4 sm:px-6">
        <summary className="mine-summary">示例与安装</summary>
        <div className="mt-3 space-y-4 border-t border-foreground/[0.06] pt-4">
          <div className="mine-tool-row">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">示例数据</p>
              <p className="mt-0.5 text-[12px] text-muted-foreground">3 天居家示例，与真实记录分开</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-9"
                onClick={() => {
                  dispatch({ type: "load-sample", today: formatLocalDate(new Date()) });
                  setMessage("已载入示例。它们和真实记录是分开的。");
                }}
              >
                载入
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="h-9"
                disabled={sampleCount === 0}
                onClick={() => {
                  dispatch({ type: "clear-sample" });
                  setMessage("已清除示例，真实记录还在。");
                }}
              >
                清除
              </Button>
            </div>
          </div>
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            生产模式下 Chrome 可安装到程序坞；Safari 支持有限。
          </p>
        </div>
      </details>

      <section className="mine-danger rounded-3xl px-5 py-5 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="mine-danger-icon" aria-hidden="true">
            <TrashIcon className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold">清除全部记录</h2>
            <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
              删除当前账号的设置、模板、自建动作、体态记录、进行中训练和全部记录，并同步到云端。建议先导出。
            </p>
            <Button
              type="button"
              variant="destructive"
              className="mt-3 h-9"
              onClick={() => {
                setConfirmed(false);
                setClearOpen(true);
              }}
            >
              清除全部
            </Button>
          </div>
        </div>
      </section>

      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />

      <AlertDialog open={replaceOpen} onOpenChange={setReplaceOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>用备份替换云端数据？</AlertDialogTitle>
            <AlertDialogDescription>当前的设置、模板和训练记录会被这份备份覆盖并写回云端。没有导出的内容找不回来。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (backup) dispatch({ type: "import-replace", backup });
                setBackup(null);
                setReplaceOpen(false);
                setMessage("已用备份替换云端数据。");
              }}
            >
              确认替换
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>清除当前账号的衡练数据？</AlertDialogTitle>
            <AlertDialogDescription>设置、模板、进行中的训练和全部记录都会删除并同步到云端。此操作无法撤销。</AlertDialogDescription>
          </AlertDialogHeader>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
            我已了解，仍要清除
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={!confirmed}
              onClick={() => {
                if (!confirmed) return;
                dispatch({ type: "clear-all" });
                setClearOpen(false);
                setMessage("已清除云端数据。");
              }}
            >
              确认清除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function formatPrefStart(value: string): string {
  if (!value) return "未设";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  return `${match[1].slice(2)}.${match[2]}.${match[3]}`;
}

function Preference({ label, value, digit }: { label: string; value: string; digit?: boolean }) {
  return (
    <div className="mine-pref">
      <dt>{label}</dt>
      <dd className={digit ? "font-digit tabular-nums" : undefined}>{value}</dd>
    </div>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="mine-stat">
      <p className="font-digit text-[1.65rem] font-semibold leading-none tabular-nums text-primary">{n}</p>
      <p className="mt-1.5 text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}
