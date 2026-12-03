import { AssistantMascot } from "@/components/assistant-mascot";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-16">
      <AssistantMascot mood="comfort" size={96} />
      <h1 className="mt-2 text-4xl tracking-tight">没有这一页</h1>
      <p className="mt-3 text-sm text-muted-foreground">回到今日，继续看训练安排。</p>
      <Link href="/" className="mt-6 inline-block text-sm underline">返回今日</Link>
    </div>
  );
}
