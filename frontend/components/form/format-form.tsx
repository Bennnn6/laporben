"use client";

import { Button, Choices, Field, TextArea, TextInput } from "@/components/ui/controls";
import type { Draft, ReportFormat } from "@/lib/types";
import { useEditor } from "./context";

type FrontMatter = Draft["front_matter"];

type FrontPage = "approval" | "originality" | "contents" | "list_of_figures" | "list_of_tables";

const FRONT_PAGES: [FrontPage, string][] = [
  ["approval", "Lembar pengesahan"],
  ["originality", "Pernyataan orisinalitas"],
  ["contents", "Daftar isi"],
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
      <Field label="Kata kunci" hint="Pisahkan dengan koma. Muncul di bawah abstrak.">
        <TextInput
          value={front.keywords}
          onChange={(event) => set("keywords", event.target.value)}
        />
      </Field>
      <Field label="Abstract (bahasa Inggris)" hint="Kosongkan kalau tidak perlu.">
        <TextArea
          lang="en"
          className="min-h-24"
          value={front.abstract_en}
          onChange={(event) => set("abstract_en", event.target.value)}
        />
      </Field>
      <Field label="Keywords">
        <TextInput
          lang="en"
          value={front.keywords_en}
          onChange={(event) => set("keywords_en", event.target.value)}
        />
      </Field>
      <Field label="Kata pengantar" hint="Kosongkan kalau tidak perlu. Nama penulis ditambahkan di akhir.">
        <TextArea
          className="min-h-24"
          value={front.preface}
          onChange={(event) => set("preface", event.target.value)}
        />
      </Field>
      <Field label="Ucapan terima kasih" hint="Kosongkan kalau tidak perlu.">
        <TextArea
          className="min-h-24"
          value={front.thanks}
          onChange={(event) => set("thanks", event.target.value)}
        />
      </Field>
    </fieldset>
  );
}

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
    <fieldset className="border-t border-desk-deep pt-6">
      <legend className="float-left mb-1 text-lg font-bold">Pengesahan dan revisi</legend>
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
            <div className="grid gap-3 sm:grid-cols-2">
              {REVISION_FIELDS.map(([key, label, example]) => (
                <Field
                  key={key}
                  label={label}
                  className={key === "note" || key === "fix" ? "sm:col-span-2" : ""}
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

export function FormatForm() {
  const { draft, update } = useEditor();
  const { format, identity } = draft;
  const isCapstoneDocument = identity.doc_type === "capstone" && identity.capstone_doc !== "buku";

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
          { value: "2.54", label: "2,54 cm", hint: "Semua sisi, seperti dokumen CD" },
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
        legend="Judul bab"
        name="judul-bab"
        value={format.chapter_style}
        onChange={set("chapter_style")}
        options={[
          { value: "bab", label: "BAB I PENDAHULUAN", hint: "Tiap bab mulai di halaman baru" },
          { value: "bab_angka", label: "BAB 1 PENDAHULUAN", hint: "Seperti buku Capstone" },
          { value: "angka", label: "1  Pendahuluan", hint: "Bab bersambung di halaman yang sama" },
        ]}
      />
      <Choices
        legend="Nomor halaman"
        name="nomor-halaman"
        value={format.page_number}
        onChange={set("page_number")}
        options={[
          { value: "bawah", label: "Tengah bawah" },
          {
            value: "kanan_atas",
            label: "Kanan atas",
            hint:
              format.chapter_style === "angka"
                ? "Di semua halaman"
                : "Halaman judul bab tetap di bawah",
          },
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
      {isCapstoneDocument && <Revisions />}
      <FrontMatterFields />
    </div>
  );
}
