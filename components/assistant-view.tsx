"use client";

import { AssistantChat } from "@/components/assistant-chat";

export function AssistantView() {
  return (
    <div className="mx-auto max-w-4xl">
      <section
        aria-label="衡练助手问答"
        className="assistant-stage soft-card flex h-[calc(100dvh-10.5rem)] min-h-[26rem] flex-col overflow-hidden rounded-3xl lg:h-[calc(100dvh-6.5rem)]"
      >
        <AssistantChat variant="page" />
      </section>
    </div>
  );
}
