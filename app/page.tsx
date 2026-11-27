import type { Metadata } from "next";
import { TodayView } from "@/components/today-view";

export const metadata: Metadata = { title: "今日" };

export default function Page() {
  return <TodayView />;
}
