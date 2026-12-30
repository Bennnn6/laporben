"use client";

import { Button, Choices, Field, TextArea } from "@/components/ui/controls";
import { applyGuideline, internshipChapters } from "@/lib/draft";
import type { Draft, ReportFormat } from "@/lib/types";
import { useEditor } from "./context";

type FrontMatter = Draft["front_matter"];

const FRONT_PAGES: [keyof FrontMatter & ("approval" | "list_of_figures" | "list_of_tables"), string][] = [
  ["approval", "Lembar pengesahan"],
  ["list_of_figures", "Daftar gambar"],
  ["list_of_tables", "Daftar tabel"],
];

function FrontMatterFields() {
  const { draft, update } = useEditor();
  const { front_matter: front } = draft;

  function set<Key extends keyof FrontMatter>(key: Key, value: FrontMatter[Key]) {
    update((next) => {
      next.front_matter[key] = value;
    });
  }

  return (
    <fieldset className="space-y-4 border-t border-desk-deep pt-6">
      <legend className="float-left mb-3 text-lg font-bold">Halaman awal</legend>
      <div className="clear-both flex flex-wrap gap-x-6 gap-y-2">
        {FRONT_PAGES.map(([key, label]) => (
          <label key={key} className="flex cursor-pointer items-center gap-2 py-1">
            <input
              type="checkbox"
              className="accent-cover"
              checked={front[key]}
              onChange={(event) => set(key, event.target.checked)}
            />
            {label}
          </label>
        ))}
      </div>
      <Field label="Abstrak" hint="Kosongkan kalau laporannya tidak memakai abstrak.">
        <TextArea
          className="min-h-24"
          value={front.abstract}
          onChange={(event) => set("abstract", event.target.value)}
        />
      </Field>
      <Field label="Kata pengantar" hint="Kosongkan kalau tidak perlu. Nama penulis ditambahkan di akhir.">
        <TextArea
          className="min-h-24"
          value={front.preface}
          onChange={(event) => set("preface", event.target.value)}
        />
      </Field>
    </fieldset>
  );
}

export function FormatForm() {
  const { draft, update, updateWithUndo } = useEditor();
  const { format } = draft;

  function set<Key extends keyof ReportFormat>(key: Key) {
    return (value: ReportFormat[Key]) =>
      update((next) => {
        next.format[key] = value;
      });
  }

  return (
    <div className="space-y-7">
      <div>
        <Choices
          legend="Pedoman"
          name="pedoman"
          value={format.guideline}
          onChange={(value) => update((next) => applyGuideline(next, value))}
          options={[
            { value: "umum", label: "Umum", hint: "Nomor halaman di tengah bawah" },
            {
              value: "telu_fte",
              label: "KP FTE Telkom University",
              hint: "Mengikuti Buku Panduan Kerja Praktik 2022",
            },
          ]}
        />
        {format.guideline === "telu_fte" && (
          <div className="mt-3 rounded-md bg-tint px-4 py-3 text-sm">
            <p>
              Nomor halaman di kanan atas, kecuali halaman judul bab. Sampul memuat perusahaan dan
              periode. Cek lagi ke dosen atau panduan terbaru, karena aturannya bisa berubah.
            </p>
            <Button
              className="mt-3"
              onClick={() =>
                updateWithUndo("Susunan bab KP dipakai.", (next) => {
                  next.chapters = internshipChapters();
                })
              }
            >
              Pakai susunan empat bab KP
            </Button>
          </div>
        )}
      </div>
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
      <FrontMatterFields />
    </div>
  );
}
