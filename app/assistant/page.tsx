import type { Metadata } from "next";
import { AssistantView } from "@/components/assistant-view";

export const metadata: Metadata = { title: "衡练助手" };

export default function Page() {
  return <AssistantView />;
}
