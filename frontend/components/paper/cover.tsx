"use client";

import { compressImage } from "@/lib/images";
import { coverKey } from "@/lib/checks";
import { readText } from "@/lib/paper";
import type { Draft, Preview } from "@/lib/types";
import { rememberProfile } from "@/lib/use-draft";
import { usePaper } from "./context";
import { RichText } from "./rich-text";
import { cm, PAPER_BUTTON, PaperButton, pt } from "./sheet";

/** Teks samar di isian yang masih kosong. Tidak ikut tercetak. */
const NAMES: Record<string, string> = {
  title: "Judul laporan",
  title_en: "Judul dalam bahasa Inggris",
  course: "Mata kuliah",
  author: "Nama kamu",
  student_id: "NIM",
  group_name: "Nama kelompok (boleh kosong)",
  class_name: "(boleh kosong)",
  study_program: "Program studi",
  faculty: "Fakultas",
  university: "Universitas",
  city: "Kota",
  supervisor: "Nama dosen",
  supervisor_id: "NIP dosen",
  assistant: "Nama asisten (boleh kosong)",
  period: "tanggal mulai - selesai",
  year: "Tahun",
};

function nameOf(field: string, draft: Draft): string {
  const [first, index, part] = field.split(".");
  if (first === "members") return part === "name" ? `Nama anggota ${Number(index) + 2}` : "NIM";
  if (field === "course" && draft.identity.doc_type === "magang") return "Tempat magang atau KP";
  return NAMES[field] ?? field;
}

export function IdentityText({
  draft,
  field,
  caps,
  className,
}: {
  draft: Draft;
  field: string;
  caps?: boolean;
  className?: string;
}) {
  const name = nameOf(field, draft);
  return (
    <RichText
      as="span"
      k={coverKey(field)}
      value={readText(draft, coverKey(field))}
      label={name}
      hint={name}
      caps={caps}
      className={className}
    />
  );
}

type Line = Preview["cover"][number][number];

function CoverText({ line, draft, parts = line.parts }: { line: Line; draft: Draft; parts?: Line["parts"] }) {
  return parts.map((part, index) =>
    part.field ? (
      <IdentityText key={part.field} draft={draft} field={part.field} caps={part.caps} />
    ) : (
      <span key={index} className="whitespace-pre-wrap">
        {part.text}
      </span>
    ),
  );
}

/** Nama dan NIM dipisah tab, jadi masing-masing satu kolom. */
function columnsOf(line: Line): Line["parts"][] {
  const columns: Line["parts"][] = [[]];
  for (const part of line.parts) {
    if (part.field || !part.text.includes("\t")) columns.at(-1)!.push(part);
    else columns.push([]);
  }
  return columns;
}

function Logo({ draft, onChange }: { draft: Draft; onChange: (logo: string | null) => void }) {
  const { logo } = draft.identity;
  return (
    <div className="group relative" style={{ margin: "auto 0" }}>
      <label className="block cursor-pointer rounded-md has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-cover">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- data URL dari pengguna
          <img
            src={logo}
            alt="Logo kampus"
            className="object-contain"
            style={{ maxWidth: cm(9), height: cm(5) }}
          />
        ) : (
          <span className={`${PAPER_BUTTON} min-h-11 px-4`}>Tambah logo kampus</span>
        )}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          aria-label={logo ? "Ganti logo" : "Tambah logo kampus"}
          onChange={async (event) => {
            const [file] = event.target.files ?? [];
            event.target.value = "";
            if (file) onChange(await compressImage(file, { maxSide: 600 }).catch(() => logo));
          }}
        />
      </label>
      {logo && (
        <PaperButton
          className="absolute top-full left-1/2 mt-1 -translate-x-1/2 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100"
          onClick={() => onChange(null)}
        >
          Hapus logo
        </PaperButton>
      )}
    </div>
  );
}

/** Isi sampul disusun server, jadi urutannya sama dengan file Word. Semua isiannya bisa diketik. */
export function Cover({ draft, preview }: { draft: Draft; preview: Preview | null }) {
  const { actions } = usePaper();
  const canAddMember = draft.identity.doc_type !== "ta" && draft.identity.members.length < 9;

  return (
    <div
      className="flex flex-col items-center gap-[1.1em] text-center leading-tight"
      style={{ minHeight: cm(23.7) }}
    >
      {!preview && <p className="my-auto font-sans text-soft">Menyiapkan sampul…</p>}
      {preview?.cover.map((group, index) => {
        if (!group.length)
          return (
            <Logo
              key={index}
              draft={draft}
              onChange={(logo) => {
                void rememberProfile({ logo });
                actions.run((next) => {
                  next.identity.logo = logo;
                }, true);
              }}
            />
          );
        const members = group.filter((line) => line.text.includes("\t"));
        const isAuthors = group.some((line) => line.parts.some((part) => part.field === "author"));
        return (
          <div
            key={index}
            className="max-w-full"
            // Sampul mengisi halaman penuh: blok pertama di atas, blok terakhir di bawah.
            style={{
              marginTop: index === 0 ? 0 : "auto",
              marginBottom: index === 0 || index === preview.cover.length - 1 ? 0 : "auto",
            }}
          >
            {group.map((line, row) => {
              const { size, bold, italic, apart } = line;
              if (!line.text.includes("\t"))
                return (
                  <div
                    key={row}
                    className={`${bold ? "font-bold" : ""} ${italic ? "italic" : ""}`}
                    // Judul diberi jarak dari nama jenis laporan di atasnya.
                    style={{ fontSize: pt(size), marginTop: row && apart ? pt(12) : 0 }}
                  >
                    <CoverText line={line} draft={draft} />
                  </div>
                );
              // Nama dan NIM kelompok jadi satu kisi supaya kolomnya rata.
              if (group[row - 1]?.text.includes("\t")) return null;
              return (
                <div
                  key={row}
                  className={`mx-auto grid w-max max-w-full grid-cols-[auto_auto] gap-x-[1.8em] text-left ${bold ? "font-bold" : ""}`}
                  style={{ fontSize: pt(size) }}
                >
                  {members.flatMap((member, person) =>
                    columnsOf(member).map((parts, column) => (
                      <span key={`${person}-${column}`}>
                        <CoverText line={member} draft={draft} parts={parts} />
                      </span>
                    )),
                  )}
                </div>
              );
            })}
            {isAuthors && canAddMember && (
              <PaperButton
                className="mt-3"
                onClick={() =>
                  actions.run((next) => {
                    next.identity.members.push({ name: "", student_id: "" });
                    return {
                      key: coverKey(`members.${next.identity.members.length - 1}.name`),
                      at: 0,
                    };
                  }, true)
                }
              >
                Tambah anggota
              </PaperButton>
            )}
          </div>
        );
      })}
    </div>
  );
}
