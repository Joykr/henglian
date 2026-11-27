import type { Metadata } from "next";
import { Suspense } from "react";
import { PlansView } from "@/components/plans-view";

export const metadata: Metadata = { title: "计划" };

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">正在打开计划…</p>}>
      <PlansView />
    </Suspense>
  );
}
