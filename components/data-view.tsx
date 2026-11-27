"use client";

import { useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { SettingsDialog } from "@/components/settings-dialog";
import { BackupIcon, SwapIcon } from "@/components/pictograms";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useStore } from "@/components/store";
import { EXPERIENCE_LABEL, FREQUENCY_LABEL, GOAL_LABEL, MODE_LABEL, STORAGE_NOTICE } from "@/lib/copy";
import { formatLocalDate } from "@/lib/dates";
import { resolveMode } from "@/lib/mode";
import { parseBackup, stateToBackup, type ParseResult } from "@/lib/transfer";
import type { BackupFile } from "@/lib/types";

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
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <header>
        <h1 className="text-3xl tracking-tight">我的</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">账号、训练偏好和备份都在这里。</p>
      </header>

      <section className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-lg font-medium text-primary-foreground"
          >
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">当前账号</p>
            <p className="truncate font-medium">{email}</p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          className="mt-4 h-10"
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
          {signingOut ? "退出中…" : "退出登录"}
        </Button>
      </section>

      <section className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-medium">我的训练偏好</h2>
            <p className="mt-1 text-sm text-muted-foreground">影响之后的计划建议，不会改已有记录。</p>
          </div>
          <Button type="button" variant="outline" className="h-9 shrink-0" onClick={() => setSettingsOpen(true)}>
            修改
          </Button>
        </div>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <Preference label="目标" value={GOAL_LABEL[settings.goal]} />
          <Preference label="经验" value={EXPERIENCE_LABEL[settings.experience]} />
          <Preference label="每周次数" value={FREQUENCY_LABEL[settings.frequency]} />
          <Preference label="当前模式" value={MODE_LABEL[resolved.mode]} />
          <Preference label="早睡目标" value={settings.sleepTarget || "未设置"} />
          <Preference label="训练起点" value={settings.trainingStartedOn || "未设置"} />
        </dl>
      </section>

      <section className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
        <h2 className="font-medium">我的训练概览</h2>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat n={realCount} label="已完成训练" />
          <Stat n={state.templates.length} label="我的模板" />
          <Stat n={state.checkins.length} label="早睡打卡" />
          <Stat n={state.active ? 1 : 0} label="进行中" />
        </div>
      </section>

      <details className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
        <summary className="cursor-pointer font-medium">备份与导入</summary>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{STORAGE_NOTICE}</p>
        <div className="mt-4 space-y-4">
          <div>
            <p className="text-sm text-muted-foreground">把当前账号的训练记录导出到本机。</p>
            <Button type="button" className="mt-3 h-10" onClick={exportJson}><BackupIcon />导出 JSON</Button>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">导入本应用导出的 JSON。合并不覆盖同编号记录；替换会覆盖云端当前数据。</p>
            <label className="mt-3 block text-sm" htmlFor="backup-file">选择备份文件
              <input id="backup-file" className="mt-2 block w-full text-sm" type="file" accept="application/json,.json" onChange={(event) => void onFile(event.target.files?.[0])} />
            </label>
            {errors.length > 0 ? <ul role="alert" className="mt-3 space-y-1 text-sm text-destructive">{errors.map((error) => <li key={error}>{error}</li>)}</ul> : null}
            {backup ? (
              <div className="mt-3 space-y-3">
                <p className="text-sm">备份：{backup.templates.length} 模板 · {backup.sessions.length} 记录（示例 {backup.sessions.filter((session) => session.isSample).length}）{backup.active ? " · 进行中" : ""}</p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" onClick={() => { dispatch({ type: "import-merge", backup }); setMessage("已合并。编号相同的记录没有重复写入。"); setBackup(null); }}>合并</Button>
                  <Button type="button" variant="destructive" onClick={() => setReplaceOpen(true)}><SwapIcon />替换云端</Button>
                </div>
              </div>
            ) : null}
          </div>
          {message ? <p className="text-sm" role="status">{message}</p> : null}
        </div>
      </details>

      <details className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
        <summary className="cursor-pointer font-medium">示例与其他</summary>
        <div className="mt-3 space-y-4">
          <div>
            <p className="text-sm text-muted-foreground">3 天居家示例，和真实记录分开，可随时清除。</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => { dispatch({ type: "load-sample", today: formatLocalDate(new Date()) }); setMessage("已载入示例。它们和真实记录是分开的。"); }}>载入示例</Button>
              <Button type="button" variant="ghost" disabled={sampleCount === 0} onClick={() => { dispatch({ type: "clear-sample" }); setMessage("已清除示例，真实记录还在。"); }}>清除示例</Button>
            </div>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">生产模式下 Chrome 可安装到程序坞；Safari 支持有限。</p>
          </div>
        </div>
      </details>

      <section className="rounded-2xl p-4 ring-1 ring-destructive/30">
        <h2 className="font-medium">清除我的全部记录</h2>
        <p className="mt-2 text-sm text-muted-foreground">删除当前账号的设置、模板、进行中的训练和全部记录，并同步到云端。建议先导出。</p>
        <Button type="button" variant="destructive" className="mt-3" onClick={() => { setConfirmed(false); setClearOpen(true); }}>清除全部</Button>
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
            <AlertDialogAction variant="destructive" onClick={() => { if (backup) dispatch({ type: "import-replace", backup }); setBackup(null); setReplaceOpen(false); setMessage("已用备份替换云端数据。"); }}>确认替换</AlertDialogAction>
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
            <AlertDialogAction variant="destructive" disabled={!confirmed} onClick={() => { if (!confirmed) return; dispatch({ type: "clear-all" }); setClearOpen(false); setMessage("已清除云端数据。"); }}>确认清除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Preference({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-background px-3 py-2 ring-1 ring-foreground/10">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-medium">{value}</dd>
    </div>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="rounded-xl bg-background px-3 py-2 ring-1 ring-foreground/10">
      <p className="font-heading text-2xl tabular-nums">{n}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
