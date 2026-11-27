import type { Metadata } from "next";
import { TrainView } from "@/components/train-view";

export const metadata: Metadata = { title: "训练" };

export default function Page() {
  return <TrainView />;
}
