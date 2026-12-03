import { AssistantMascot } from "@/components/assistant-mascot";
export default function Loading() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 py-4" aria-busy="true" aria-label="正在打开页面">
      <div className="flex items-center gap-2">
        <AssistantMascot mood="thinking" size={44} />
        <div className="h-8 w-32 animate-pulse rounded-lg bg-muted" />
      </div>
      <div className="h-28 animate-pulse rounded-2xl bg-card ring-1 ring-foreground/10" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="h-40 animate-pulse rounded-2xl bg-card ring-1 ring-foreground/10" />
        <div className="h-40 animate-pulse rounded-2xl bg-card ring-1 ring-foreground/10" />
      </div>
    </div>
  );
}
