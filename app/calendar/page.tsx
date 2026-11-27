import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarView } from "@/components/calendar-view";

export const metadata: Metadata = { title: "月历" };

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">正在打开月历…</p>}>
      <CalendarView />
    </Suspense>
  );
}
