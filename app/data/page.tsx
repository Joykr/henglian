import type { Metadata } from "next";
import { DataView } from "@/components/data-view";

export const metadata: Metadata = { title: "我的" };

export default function Page() {
  return <DataView />;
}
