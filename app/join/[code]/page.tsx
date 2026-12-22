import type { Metadata } from "next";
import { StudentRoom } from "@/components/StudentRoom";

export const metadata: Metadata = { title: "Quiz" };
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  return <StudentRoom code={(await params).code.toUpperCase().slice(0, 6)} />;
}
