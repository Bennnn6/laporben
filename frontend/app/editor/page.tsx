import type { Metadata } from "next";
import { ReportEditor } from "@/components/editor";

export const metadata: Metadata = { title: "Laporan" };

export default function EditorPage() {
  return <ReportEditor />;
}
