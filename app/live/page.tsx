import type { Metadata } from "next";
import { LiveStart } from "@/components/LiveStart";
import { hasStorage } from "@/lib/server/db";

export const metadata: Metadata = { title: "Live class" };
export const dynamic = "force-dynamic";
export default function Page() {
  return <LiveStart on={hasStorage()} />;
}
