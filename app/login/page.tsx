"use client";

import { AssistantMascot } from "@/components/assistant-mascot";
import { FormEvent, Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { readCachedAccount } from "@/lib/account-cache";

function describeAuthError(code: string | null, description: string | null): string | undefined {
  if (!code && !description) return undefined;
  if (code === "otp_expired") return "邮箱确认链接已失效，请直接用密码登录。";
  if (code === "access_denied") return description ? decodeURIComponent(description.replace(/\+/g, " ")) : "授权被拒绝。";
  if (code === "auth_callback_failed") return description ? decodeURIComponent(description) : "登录回调失败，请再试一次。";
  if (code === "auth_callback_missing") return "缺少登录凭证，请直接用密码登录。";
  return description ? decodeURIComponent(description.replace(/\+/g, " ")) : undefined;
}

function LoginForm() {
  const searchParams = useSearchParams();
  const { signIn, signUp } = useAuth();
  const navigating = useRef(false);
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [info, setInfo] = useState<string | undefined>();

  useEffect(() => {
    const cached = readCachedAccount();
    if (cached?.email) setEmail(cached.email);
    setError(describeAuthError(searchParams.get("error_code") ?? searchParams.get("error"), searchParams.get("error_description")));
  }, [searchParams]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (navigating.current) return;
    setBusy(true);
    setError(undefined);
    setInfo(undefined);
    try {
      if (mode === "in") {
        const result = await signIn(email.trim(), password);
        if (result.error) {
          setError(result.error);
          return;
        }
      } else {
        const result = await signUp(email.trim(), password);
        if (result.error) {
          setError(result.error);
          return;
        }
        if (result.needsConfirm) {
          setInfo("注册成功，但仍需邮箱确认。请在 Supabase 关闭 Confirm email。");
          setMode("in");
          return;
        }
      }

      // 等 cookie 写入后再跳，避免中间件读不到会话。
      navigating.current = true;
      await new Promise((resolve) => window.setTimeout(resolve, 50));
      window.location.replace("/");
    } finally {
      if (!navigating.current) setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center gap-6 px-4 py-10">
      <header>
        <AssistantMascot mood="cheer" size={84} />
        <p className="text-sm text-muted-foreground">衡练 · 云端记录</p>
        <h1 className="mt-1 font-heading text-3xl tracking-tight">{mode === "in" ? "登录" : "注册"}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          训练数据以云端为准。登录后可在多台设备使用同一份记录。
        </p>
      </header>

      <form className="space-y-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10" onSubmit={(e) => void onSubmit(e)}>
        <label className="block space-y-1.5 text-sm">
          <span>邮箱</span>
          <Input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </label>
        <label className="block space-y-1.5 text-sm">
          <span>密码（至少 6 位）</span>
          <Input
            type="password"
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
        {info ? <p className="text-sm text-muted-foreground" role="status">{info}</p> : null}
        <Button type="submit" className="h-10 w-full" disabled={busy || navigating.current}>
          {busy ? "请稍候…" : mode === "in" ? "登录" : "注册并登录"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {mode === "in" ? "还没有账号？" : "已经有账号？"}{" "}
        <button
          type="button"
          className="text-foreground underline-offset-4 hover:underline"
          onClick={() => {
            setMode(mode === "in" ? "up" : "in");
            setError(undefined);
            setInfo(undefined);
          }}
        >
          {mode === "in" ? "注册" : "去登录"}
        </button>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md px-4 py-10 text-sm text-muted-foreground">加载登录页…</div>}>
      <LoginForm />
    </Suspense>
  );
}
