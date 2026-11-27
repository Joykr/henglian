import type { Metadata } from "next";
import { Suspense } from "react";
import { PlansView } from "@/components/plans-view";

export const metadata: Metadata = { title: "计划" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="cloud-loading flex min-h-[40vh] items-center justify-center" role="status" aria-label="加载中">
          <div className="cloud-loading-mark" aria-hidden="true">
            <span className="cloud-loading-spinner" />
          </div>
        </div>
      }
    >
      <PlansView />
    </Suspense>
  );
}
