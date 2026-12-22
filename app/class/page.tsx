import type { Metadata } from "next";
import { Workspace } from "@/components/Workspace";

export const metadata: Metadata = { title: "Run a class" };
export default function ClassPage() {
  return <Workspace />;
}
