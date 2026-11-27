"use client";

import { useState } from "react";
import { STORAGE_NOTICE } from "@/lib/copy";
import { formatLocalDate } from "@/lib/dates";
import { parseBackup, stateToBackup, type ParseResult } from "@/lib/transfer";
import type { BackupFile } from "@/lib/types";
import { useStore } from "@/components/store";
import { BackupIcon, SwapIcon } from "@/components/pictograms";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export function DataView() {
  const { state, dispatch } = useStore();
  const [errors, setErrors] = useState<string[]>([]);
  const [backup, setBackup] = useState<BackupFile | null>(null);
  const [message, setMessage] = useState<string | undefined>();
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const realCount = state.sessions.filter((session) => !session.isSample).length;
  const sampleCount = state.sessions.length - realCount;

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
        <h1 className="text-3xl tracking-tight">数据</h1>
        <details className="mt-2">
          <summary className="cursor-pointer text-sm text-muted-foreground">保存说明</summary>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{STORAGE_NOTICE}</p>
        </details>
      </header>
      <section className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
        <h2 className="font-medium">当前账号云端数据</h2>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat n={realCount} label="已保存训练" />
          <Stat n={sampleCount} label="示例" />
          <Stat n={state.templates.length} label="模板" />
          <Stat n={state.active ? 1 : 0} label="进行中" />
        </div>
        <Button type="button" className="mt-4 h-10" onClick={exportJson}><BackupIcon />导出 JSON</Button>
        {message ? <p className="mt-3 text-sm" role="status">{message}</p> : null}
      </section>
      <section className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
        <h2 className="font-medium">导入备份</h2>
        <p className="mt-2 text-sm text-muted-foreground" title="只接受衡练导出的 JSON。合并保留当前设置并跳过编号相同的记录；替换会用备份覆盖当前账号的云端数据。">仅接受本应用 JSON · 合并不覆盖，替换会覆盖云端当前数据</p>
        <label className="mt-3 block text-sm" htmlFor="backup-file">选择备份文件
          <input id="backup-file" className="mt-2 block w-full text-sm" type="file" accept="application/json,.json" onChange={(event) => void onFile(event.target.files?.[0])} />
        </label>
        {errors.length > 0 ? <ul role="alert" className="mt-3 space-y-1 text-sm text-destructive">{errors.map((error) => <li key={error}>{error}</li>)}</ul> : null}
        {backup ? (
          <div className="mt-4 space-y-3">
            <p className="text-sm">备份：{backup.templates.length} 模板 · {backup.sessions.length} 记录（示例 {backup.sessions.filter((session) => session.isSample).length}）{backup.active ? " · 进行中" : ""}</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => { dispatch({ type: "import-merge", backup }); setMessage("已合并。编号相同的记录没有重复写入。"); setBackup(null); }}>合并</Button>
              <Button type="button" variant="destructive" onClick={() => setReplaceOpen(true)}><SwapIcon />替换云端</Button>
            </div>
          </div>
        ) : null}
      </section>
      <section className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
        <h2 className="font-medium">示例数据</h2>
        <p className="mt-2 text-sm text-muted-foreground" title="三天居家哑铃示例，月历上标成「示例」。重新载入只替换示例，不改你的真实训练。">3 天居家示例 · 与真实记录分开</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => { dispatch({ type: "load-sample", today: formatLocalDate(new Date()) }); setMessage("已载入示例。它们和真实记录是分开的。"); }}>载入示例</Button>
          <Button type="button" variant="ghost" disabled={sampleCount === 0} onClick={() => { dispatch({ type: "clear-sample" }); setMessage("已清除示例，真实记录还在。"); }}>清除示例</Button>
        </div>
      </section>
      <section className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
        <h2 className="font-medium">离线使用</h2>
        <p className="mt-2 text-sm text-muted-foreground" title="生产模式下 Chrome 可安装到程序坞；Safari 支持有限。这不是 Mac App Store 的 .app，也没有单独安装包。">生产模式可安装到程序坞 · Safari 支持有限</p>
      </section>
      <section className="rounded-2xl p-4 ring-1 ring-destructive/30">
        <h2 className="font-medium">清除全部云端数据</h2>
        <p className="mt-2 text-sm text-muted-foreground" title="会删除设置、模板、进行中的训练和全部记录（含示例），并同步写回云端。建议先导出 JSON。">删除当前账号全部训练数据 · 建议先导出</p>
        <Button type="button" variant="destructive" className="mt-3" onClick={() => { setConfirmed(false); setClearOpen(true); }}>清除全部</Button>
      </section>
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

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="rounded-xl bg-background px-3 py-2 ring-1 ring-foreground/10">
      <p className="font-heading text-2xl tabular-nums">{n}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
