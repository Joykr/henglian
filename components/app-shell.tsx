"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ChevronRightIcon, HelpIcon, NavAssistantIcon, NavCalendarIcon, NavDataIcon, NavLibraryIcon, NavTodayIcon, PlayIcon } from "@/components/pictograms";
import { AssistantFloat } from "@/components/assistant-float";
import { ModePanel } from "@/components/mode-panel";
import { SleepCheckinCard } from "@/components/sleep-checkin-card";
import { STORAGE_NOTICE } from "@/lib/copy";
import { elapsedMs } from "@/lib/session";
import { formatClock } from "@/lib/format";
import { HelpDialog } from "@/components/help-dialog";
import { useAuth } from "@/components/auth-provider";
import { useStore } from "@/components/store";
import { Button } from "@/components/ui/button";

const NAV: { href: string; label: string; mobileLabel?: string; icon: typeof NavTodayIcon }[] = [
  { href: "/", label: "今日", icon: NavTodayIcon },
  { href: "/assistant", label: "衡练助手", mobileLabel: "助手", icon: NavAssistantIcon },
  { href: "/library", label: "动作", icon: NavLibraryIcon },
  { href: "/calendar", label: "月历", icon: NavCalendarIcon },
  { href: "/data", label: "我的", icon: NavDataIcon },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLogin = pathname === "/login";
  const { ready: authReady, user } = useAuth();
  const { ready, warning, syncing, state } = useStore();
  const [helpOpen, setHelpOpen] = useState(false);

  // 中间件只检查本地 cookie，若客户端校验会话已失效则主动跳回登录页，避免卡在空白加载态。
  useEffect(() => {
    if (!isLogin && authReady && !user) {
      router.replace("/login");
    }
  }, [authReady, isLogin, router, user]);
  // 点击后先高亮目标 tab，不等路由响应，避免切换时的“卡住没反应”。
  const [optimisticPath, setOptimisticPath] = useState(pathname);
  useEffect(() => setOptimisticPath(pathname), [pathname]);

  const prefetchRoute = useCallback((href: string) => {
    if (href !== pathname) router.prefetch(href);
  }, [pathname, router]);

  // 空闲时把五个 tab 的页面代码提前取回来，首次切换也不用等按需加载。
  useEffect(() => {
    if (!ready || isLogin) return;
    const queue = NAV.map((item) => item.href).filter((href) => href !== pathname);
    let cancelled = false;
    let handle = 0;
    const runNext = () => {
      if (cancelled) return;
      const href = queue.shift();
      if (!href) return;
      router.prefetch(href);
      handle = scheduleIdle(runNext);
    };
    handle = scheduleIdle(runNext);
    return () => { cancelled = true; cancelIdle(handle); };
  }, [isLogin, pathname, ready, router]);

  useEffect(() => {
    const isDark = state.settings.theme === "dark" || state.settings.skin === "obsidian";
    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.dataset.skin = state.settings.skin;
  }, [state.settings.skin, state.settings.theme]);
  const active = state.active;
  const elapsed = active ? elapsedMs(active.segments, Date.now(), active.status) : 0;

  if (isLogin) {
    return <div className="min-h-screen bg-background">{children}</div>;
  }

  if (!ready) {
    return (
      <div className="cloud-loading flex min-h-screen items-center justify-center px-6" role="status" aria-live="polite" aria-busy="true" aria-label="加载中">
        <div className="cloud-loading-mark" aria-hidden="true">
          <span className="cloud-loading-spinner" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <a className="skip-link" href="#main">跳到主要内容</a>
      <div className="lg:grid lg:grid-cols-[11.5rem_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-screen flex-col border-r border-foreground/10 bg-card/80 px-3 py-5 lg:flex">
          <nav aria-label="主导航" className="mt-2 flex flex-col gap-1">
            {NAV.map((item) => (
              <NavLink key={item.href} href={item.href} label={item.label} icon={item.icon} current={isCurrent(optimisticPath, item.href)} onPrefetch={() => prefetchRoute(item.href)} onNavigate={() => { setOptimisticPath(item.href); prefetchRoute(item.href); }} />
            ))}
          </nav>
          <Button type="button" variant="ghost" size="icon" className="mt-auto size-9" aria-label="帮助" title="帮助" onClick={() => setHelpOpen(true)}><HelpIcon /></Button>
        </aside>
        <div className="min-w-0">
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-foreground/[0.06] bg-background/70 px-4 py-3 backdrop-blur-xl lg:px-8">
            <ModePanel />
            <SleepCheckinCard />
          </header>
          {warning ? <p className="mx-4 mt-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive lg:mx-8" role="status">{warning}</p> : null}
          {syncing ? <p className="mx-4 mt-2 text-xs text-muted-foreground lg:mx-8" role="status">正在同步到云端…</p> : null}
          {active ? (
            <div className="mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-primary px-4 py-3 text-primary-foreground lg:mx-8">
              <p className="inline-flex items-center gap-2 text-sm"><PlayIcon className="size-4" />{active.status === "paused" ? "已暂停" : "训练中"} · {formatClock(elapsed)}</p>
              <Link href="/train" aria-label="回到训练" title="回到训练" className="inline-flex size-8 items-center justify-center rounded-lg bg-primary-foreground text-primary"><ChevronRightIcon className="size-4" /></Link>
            </div>
          ) : null}
          <main id="main" className="px-4 py-6 pb-28 lg:px-8 lg:pb-12">
            {children}
          </main>
        </div>
      </div>
      <nav aria-label="底部导航" className="glass-bar fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-foreground/[0.06] px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1.5 lg:hidden">
        {NAV.map((item) => {
          const Icon = item.icon;
          const current = isCurrent(optimisticPath, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch
              scroll={false}
              aria-current={current ? "page" : undefined}
              onPointerEnter={() => prefetchRoute(item.href)}
              onFocus={() => prefetchRoute(item.href)}
              onClick={() => { setOptimisticPath(item.href); prefetchRoute(item.href); }}
              className={`relative flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] transition-all duration-200 ${current ? "text-primary" : "text-muted-foreground"}`}
            >
              {item.href === "/" ? (
                <span data-active={current ? "true" : "false"} className={`bottom-nav-icon flex size-9 items-center justify-center rounded-2xl transition-all duration-200 ${current ? "bg-primary text-primary-foreground shadow-[0_5px_14px_-6px_var(--primary)]" : "bg-primary/10 text-primary"}`}>
                  <Icon aria-hidden="true" className="size-[18px]" />
                </span>
              ) : (
                <>
                  <span data-active={current ? "true" : "false"} className={`bottom-nav-icon flex size-9 items-center justify-center rounded-2xl transition-colors ${current ? "bg-primary/10" : ""}`}>
                    <Icon aria-hidden="true" className={`size-[19px] ${current ? "" : "opacity-80"}`} />
                  </span>
                </>
              )}
              <span className={current ? "font-medium" : ""}>{item.mobileLabel ?? item.label}</span>
              {current ? <span aria-hidden="true" className="bottom-nav-dot absolute bottom-0 size-1 rounded-full bg-[oklch(0.86_0.17_145)]" /> : null}
            </Link>
          );
        })}
      </nav>
      <p className="sr-only">{STORAGE_NOTICE}</p>
      <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
      <AssistantFloat />
    </div>
  );
}

function NavLink({ href, label, icon: Icon, current, onPrefetch, onNavigate }: { href: string; label: string; icon: typeof NavTodayIcon; current: boolean; onPrefetch: () => void; onNavigate: () => void }) {
  return (
    <Link
      href={href}
      prefetch
      scroll={false}
      aria-current={current ? "page" : undefined}
      onPointerEnter={onPrefetch}
      onFocus={onPrefetch}
      onClick={onNavigate}
      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors duration-200 ${current ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
    >
      <Icon aria-hidden="true" className="size-4" />
      {label}
    </Link>
  );
}

function scheduleIdle(callback: () => void): number {
  if (typeof window.requestIdleCallback === "function") return window.requestIdleCallback(callback, { timeout: 1500 });
  return window.setTimeout(callback, 120);
}

function cancelIdle(handle: number): void {
  if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(handle);
  else window.clearTimeout(handle);
}

function isCurrent(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
