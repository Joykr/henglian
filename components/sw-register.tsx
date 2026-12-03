"use client";

import { useEffect } from "react";

const DEV_CLEANUP_KEY = "henglian-dev-sw-cleanup-v1";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    // 开发模式下不再注册 Service Worker；同时清掉过去访问生产构建时残留的注册，
    // 避免旧 SW 拦截 /_next/static/*.js 后因热更新文件失效导致整页请求全挂。
    if (process.env.NODE_ENV !== "production") {
      if (sessionStorage.getItem(DEV_CLEANUP_KEY)) return;
      sessionStorage.setItem(DEV_CLEANUP_KEY, "1");
      navigator.serviceWorker.getRegistrations()
        .then(async (registrations) => {
          await Promise.all(registrations.map((registration) => registration.unregister()));
          if ("caches" in window) {
            const keys = await caches.keys();
            await Promise.all(keys.filter((key) => key.startsWith("henglian-")).map((key) => caches.delete(key)));
          }
          if (registrations.length > 0) window.location.reload();
        })
        .catch(() => {
          // 清理失败不影响页面本身，用户仍可在 DevTools 中手动 Unregister。
        });
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch(() => {
      // 浏览器不支持或注册失败时，本地记录仍然可用。
    });
  }, []);
  return null;
}
