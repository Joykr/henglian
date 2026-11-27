import type { Metadata } from "next";
import { LibraryView } from "@/components/library-view";

export const metadata: Metadata = { title: "动作库" };

export default function Page() {
  return <LibraryView />;
}
