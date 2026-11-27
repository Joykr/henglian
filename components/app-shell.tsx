"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ChevronRightIcon, HelpIcon, MoonIcon, NavCalendarIcon, NavDataIcon, NavLibraryIcon, NavPlansIcon, NavTodayIcon, PlayIcon, SettingsIcon, SunIcon } from "@/components/pictograms";
import { STORAGE_NOTICE } from "@/lib/copy";
import { elapsedMs } from "@/lib/session";
import { formatClock } from "@/lib/format";
import { HelpDialog } from "@/components/help-dialog";
import { SettingsDialog } from "@/components/settings-dialog";
import { useStore } from "@/components/store";
import { Button } from "@/components/ui/button";

const NAV = [
  { href: "/", label: "今日", icon: NavTodayIcon },
  { href: "/plans", label: "计划", icon: NavPlansIcon },
  { href: "/library", label: "动作", icon: NavLibraryIcon },
  { href: "/calendar", label: "月历", icon: NavCalendarIcon },
  { href: "/data", label: "数据", icon: NavDataIcon },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLogin = pathname === "/login";
  const { ready, warning, syncing, state, dispatch } = useStore();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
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
    if (isLogin) return;
    document.documentElement.classList.toggle("dark", state.settings.theme === "dark");
  }, [isLogin, state.settings.theme]);
  const active = state.active;
  const elapsed = active ? elapsedMs(active.segments, Date.now(), active.status) : 0;

  if (isLogin) {
    return <div className="min-h-screen bg-background">{children}</div>;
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
            <Link href="/" aria-label="衡练首页" className="flex items-center gap-2.5">
              <Mark />
              <span className="font-heading text-xl tracking-tight sm:text-2xl">衡练</span>
            </Link>
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={state.settings.theme === "dark"}
                aria-label={state.settings.theme === "dark" ? "切换浅色" : "切换深色"}
                title={state.settings.theme === "dark" ? "切换浅色" : "切换深色"}
                data-mode={state.settings.theme}
                data-testid="theme-switch"
                className="theme-switch focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                onClick={() => dispatch({ type: "patch-settings", theme: state.settings.theme === "dark" ? "light" : "dark" })}
              >
                <span aria-hidden="true" className="theme-switch-thumb" />
                <span aria-hidden="true" className="theme-switch-icon" data-active={state.settings.theme === "dark"}>
                  <MoonIcon className="size-3.5" />
                </span>
                <span aria-hidden="true" className="theme-switch-icon" data-active={state.settings.theme === "light"}>
                  <SunIcon className="size-3.5" />
                </span>
              </button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="header-controls size-9 rounded-full border-0 hover:bg-foreground/[0.07]"
                style={{ transform: "none", translate: "none", scale: "none" }}
                aria-label="目标与经验"
                title="目标与经验"
                onClick={() => setSettingsOpen(true)}
              ><SettingsIcon /></Button>
            </div>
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
            {ready ? children : <p className="text-muted-foreground">读取云端记录…</p>}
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
                <span className={`flex size-9 items-center justify-center rounded-2xl transition-all duration-200 ${current ? "bg-primary text-primary-foreground shadow-[0_5px_14px_-6px_var(--primary)]" : "bg-primary/10 text-primary"}`}>
                  <Icon aria-hidden="true" className="size-[18px]" />
                </span>
              ) : (
                <>
                  <span className={`flex size-9 items-center justify-center rounded-2xl transition-colors ${current ? "bg-primary/10" : ""}`}>
                    <Icon aria-hidden="true" className={`size-[19px] ${current ? "" : "opacity-80"}`} />
                  </span>
                </>
              )}
              <span className={current ? "font-medium" : ""}>{item.label}</span>
              {current ? <span aria-hidden="true" className="absolute bottom-0 size-1 rounded-full bg-[oklch(0.86_0.17_145)]" /> : null}
            </Link>
          );
        })}
      </nav>
      <p className="sr-only">{STORAGE_NOTICE}</p>
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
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

function Mark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className="size-8 drop-shadow-[0_3px_8px_color-mix(in_oklch,var(--primary)_45%,transparent)]">
      <defs>
        <linearGradient id="markGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="color-mix(in oklch, var(--primary) 78%, oklch(0.7 0.16 155))" />
          <stop offset="1" stopColor="var(--primary)" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="10" fill="url(#markGrad)" />
      <rect x="7" y="8" width="18" height="3" rx="1.5" fill="white" />
      <rect x="7" y="14.5" width="14" height="3" rx="1.5" fill="white" />
      <rect x="7" y="21" width="10" height="3" rx="1.5" fill="white" />
    </svg>
  );
}

function isCurrent(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
