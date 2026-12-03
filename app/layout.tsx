import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/app-shell";
import { AssistantProvider } from "@/components/assistant-provider";
import { AuthProvider } from "@/components/auth-provider";
import { ServiceWorkerRegister } from "@/components/sw-register";
import { StoreProvider } from "@/components/store";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "衡练", template: "%s · 衡练" },
  description: "出差无器械与居家哑铃可切换的三分化训练打卡。登录后数据保存在云端。",
  applicationName: "衡练",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "衡练", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#185c4a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">
        <TooltipProvider>
          <AuthProvider>
            <StoreProvider>
              <AssistantProvider>
                <AppShell>{children}</AppShell>
                <ServiceWorkerRegister />
              </AssistantProvider>
            </StoreProvider>
          </AuthProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
