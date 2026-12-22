import type { Metadata } from "next";
import { LiveConsole } from "@/components/LiveConsole";

export const metadata: Metadata = { title: "Live class" };
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  return <LiveConsole code={(await params).code.toUpperCase().slice(0, 6)} />;
}
