"use client";

import { AssistantMascot } from "@/components/assistant-mascot";
import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-16">
      <AssistantMascot mood="comfort" size={96} />
      <h1 className="mt-2 text-4xl tracking-tight">这一页没有正常显示</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">可以再试一次。已经写在这台浏览器里的训练记录不会因此被上传。</p>
      <Button type="button" className="mt-6 h-10" onClick={reset}>再试一次</Button>
    </div>
  );
}
