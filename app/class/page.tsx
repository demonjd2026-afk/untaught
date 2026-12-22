import type { Metadata } from "next";
import { Workspace } from "@/components/Workspace";

export const metadata: Metadata = { title: "Class simulator" };
export default function ClassPage() {
  return <Workspace />;
}
