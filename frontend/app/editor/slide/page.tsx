import type { Metadata } from "next";
import { SlideMaker } from "@/components/slide-maker";

export const metadata: Metadata = { title: "Slide" };

export default function SlidePage() {
  return <SlideMaker />;
}
