"use client";

import { useEditor } from "@/components/form/context";
import { Button, Field, Select, TextInput } from "@/components/ui/controls";
import { MiniPaper } from "@/components/start/mini-paper";
import { starterPreface } from "@/lib/preface";
import type { FrontText } from "@/lib/paper";
import type { Draft, ReportFormat } from "@/lib/types";

type FrontMatter = Draft["front_matter"];

type Option = [value: string, label: string];
const OPTIONS: [key: keyof ReportFormat, label: string, options: Option[]][] = [
  [
    "margin",
    "Margin",
    [
      ["4-3-3-3", "4-3-3-3 cm, untuk dijilid"],
      ["3-3-3-3", "3 cm di semua sisi"],
      ["2.54", "2,54 cm di semua sisi"],
    ],
  ],
  [
    "font",
    "Huruf",
    [
      ["times", "Times New Roman 12"],
      ["arial", "Arial 11"],
    ],
  ],
  [
    "spacing",
    "Spasi baris",
    [
      ["1.5", "1,5"],
      ["1.15", "1,15"],
    ],
  ],
  [
    "chapter_style",
    "Judul bab",
    [
      ["bab", "BAB I PENDAHULUAN"],
      ["bab_angka", "BAB 1 PENDAHULUAN"],
      ["angka", "1  Pendahuluan, bersambung"],
    ],
  ],
  [
    "page_number",
    "Nomor halaman",
    [
      ["bawah", "Tengah bawah"],
      ["kanan_atas", "Kanan atas"],
    ],
  ],
  [
    "citation_style",
    "Gaya sitasi",
    [
      ["ieee", "IEEE, contoh [1]"],
      ["apa", "APA, contoh (Wijaya, 2021)"],
    ],
  ],
];

type FrontPage = "approval" | "originality" | "contents" | "list_of_figures" | "list_of_tables";

const PAGES: [FrontPage | FrontText, string][] = [
  ["approval", "Lembar pengesahan"],
  ["originality", "Pernyataan orisinalitas"],
  ["abstract", "Abstrak"],
  ["abstract_en", "Abstract (bahasa Inggris)"],
  ["preface", "Kata pengantar"],
  ["thanks", "Ucapan terima kasih"],
  ["contents", "Daftar isi"],
  ["list_of_figures", "Daftar gambar"],
  ["list_of_tables", "Daftar tabel"],
];

/** Halaman bertulisan dibuka dengan teks awal, lalu isinya diketik di kertas. */
function FrontPages({ onShow }: { onShow: (outline: string) => void }) {
  const { draft, update, updateWithUndo } = useEditor();
  const front = draft.front_matter;

  function toggle(key: FrontPage | FrontText, label: string, on: boolean) {
    if (typeof front[key] === "boolean") {
      update((next) => {
        next.front_matter[key as FrontPage] = on;
      }, true);
      if (on) onShow(`depan:${OUTLINES[key as FrontPage]}`);
      return;
    }
    const text = key as FrontText;
    if (on) {
      update((next) => {
        next.front_matter[text] = text === "preface" ? starterPreface(next) : " ";
      }, true);
      onShow(`depan:${text}`);
      return;
    }
    const clear = (next: Draft) => {
      next.front_matter[text] = "";
    };
    if (front[text].trim()) updateWithUndo(`${label} dihapus.`, clear);
    else update(clear, true);
  }

  return (
    <fieldset className="border-t border-line pt-5">
      <legend className="float-left mb-1 font-bold">Halaman awal</legend>
      <ul className="clear-both">
        {PAGES.map(([key, label]) => (
          <li key={key}>
            <label className="flex min-h-10 cursor-pointer items-center gap-2.5 max-xl:min-h-11">
              <input
                type="checkbox"
                className="size-4.5 accent-cover"
                checked={Boolean(front[key])}
                onChange={(event) => toggle(key, label, event.target.checked)}
              />
              {label}
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

const OUTLINES: Record<FrontPage, string> = {
  approval: "pengesahan",
  originality: "orisinalitas",
  contents: "isi",
  list_of_figures: "figure",
  list_of_tables: "table",
};

type Revision = FrontMatter["revisions"][number];

const REVISION_FIELDS: [keyof Revision, string, string][] = [
  ["version", "Versi", "01"],
  ["date", "Tanggal", "24/11/2026"],
  ["note", "Masukan", "Bobot kriteria belum dijelaskan"],
  ["fix", "Perbaikan yang dilakukan", "Menambah alasan pemilihan bobot"],
  ["pages", "Halaman", "3, 4"],
];

/** Isi tabel Timeline Revisi Dokumen pada dokumen CD. */
function Revisions() {
  const { draft, update } = useEditor();
  const { revisions } = draft.front_matter;

  return (
    <fieldset className="border-t border-line pt-5">
      <legend className="float-left mb-1 font-bold">Pengesahan dan revisi</legend>
      <Field label="Tanggal pengesahan" className="clear-both pt-3">
        <TextInput
          placeholder="Kosongkan untuk ditulis tangan"
          value={draft.identity.approved_on}
          onChange={({ target }) =>
            update((next) => {
              next.identity.approved_on = target.value;
            })
          }
        />
      </Field>
      <ol className="mt-5 space-y-6">
        {revisions.map((revision, index) => (
          <li key={index}>
            <div className="mb-2 flex items-center justify-between">
              <p className="font-semibold">Revisi {index + 1}</p>
              <Button
                kind="danger"
                aria-label={`Hapus revisi ${index + 1}`}
                onClick={() =>
                  update((next) => {
                    next.front_matter.revisions.splice(index, 1);
                  })
                }
              >
                Hapus
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {REVISION_FIELDS.map(([key, label, example]) => (
                <Field
                  key={key}
                  label={label}
                  className={key === "note" || key === "fix" ? "col-span-2" : ""}
                >
                  <TextInput
                    placeholder={example}
                    value={revision[key]}
                    onChange={({ target }) =>
                      update((next) => {
                        next.front_matter.revisions[index][key] = target.value;
                      })
                    }
                  />
                </Field>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <Button
        className="mt-4"
        disabled={revisions.length >= 20}
        onClick={() =>
          update((next) => {
            const version = String(revisions.length + 1).padStart(2, "0");
            next.front_matter.revisions.push({ version, date: "", note: "", fix: "", pages: "" });
          })
        }
      >
        Tambah revisi
      </Button>
    </fieldset>
  );
}

export function FormatPanel({
  name,
  onTemplate,
  onShow,
}: {
  /** Nama jenis laporan yang dipakai sekarang. */
  name: string;
  onTemplate: () => void;
  /** Gulir kertas ke halaman yang baru dinyalakan. */
  onShow: (outline: string) => void;
}) {
  const { draft, update } = useEditor();
  const { format, identity } = draft;
  const isCapstoneDocument = identity.doc_type === "capstone" && identity.capstone_doc !== "buku";

  return (
    <div className="space-y-5">
      <div className="flex gap-4">
        <div className="w-28 shrink-0 max-sm:w-24">
          <MiniPaper
            name={name}
            chapters={draft.chapters}
            arabic={format.chapter_style === "angka"}
            small
          />
        </div>
        <div className="min-w-0">
          <p className="leading-snug font-bold">{name}</p>
          <p className="mt-1 mb-3 text-sm text-soft">
            {format.guideline === "telkom" ? "Format Telkom University" : "Format umum"}
          </p>
          <Button onClick={onTemplate}>Ganti template</Button>
        </div>
      </div>
      <div className="space-y-3 border-t border-line pt-5">
        {OPTIONS.map(([key, label, options]) => (
          <Field key={key} label={label}>
            <Select
              value={String(format[key])}
              onChange={(event) => {
                const { value } = event.target;
                update((next) => {
                  Object.assign(next.format, { [key]: key === "spacing" ? Number(value) : value });
                }, true);
              }}
            >
              {options.map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </Select>
          </Field>
        ))}
      </div>
      <FrontPages onShow={onShow} />
      {isCapstoneDocument && <Revisions />}
    </div>
  );
}
