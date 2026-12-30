"use client";

import { Choices } from "@/components/ui/controls";
import type { ReportFormat } from "@/lib/types";
import { useEditor } from "./context";

export function FormatForm() {
  const { draft, update } = useEditor();
  const { format } = draft;

  function set<Key extends keyof ReportFormat>(key: Key) {
    return (value: ReportFormat[Key]) =>
      update((next) => {
        next.format[key] = value;
      });
  }

  return (
    <div className="space-y-7">
      <Choices
        legend="Margin"
        name="margin"
        value={format.margin}
        onChange={set("margin")}
        options={[
          { value: "4-3-3-3", label: "4-3-3-3 cm", hint: "Kiri 4 cm, untuk laporan yang dijilid" },
          { value: "3-3-3-3", label: "3-3-3-3 cm", hint: "Semua sisi sama" },
        ]}
      />
      <Choices
        legend="Huruf"
        name="huruf"
        value={format.font}
        onChange={set("font")}
        options={[
          { value: "times", label: "Times New Roman 12" },
          { value: "arial", label: "Arial 11" },
        ]}
      />
      <Choices
        legend="Spasi baris"
        name="spasi"
        value={format.spacing}
        onChange={set("spacing")}
        options={[
          { value: 1.5, label: "1,5" },
          { value: 1.15, label: "1,15" },
        ]}
      />
      <Choices
        legend="Gaya sitasi"
        name="sitasi"
        value={format.citation_style}
        onChange={set("citation_style")}
        options={[
          { value: "ieee", label: "IEEE", hint: "[1], urut kemunculan di teks" },
          { value: "apa", label: "APA", hint: "(Wijaya, 2021), urut abjad" },
        ]}
      />
    </div>
  );
}
