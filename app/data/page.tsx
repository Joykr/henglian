import type { Metadata } from "next";
import { DataView } from "@/components/data-view";

export const metadata: Metadata = { title: "数据" };

export default function Page() {
  return <DataView />;
}
