import { newChapter, newSection } from "./draft.ts";
import { blankTable } from "./ready-tables.ts";
import type { CapstoneDoc, ReportType } from "./templates.ts";
import type { BlockType, Chapter, Draft, Section } from "./types.ts";

export type TemplateGroup = "Tugas kuliah" | "Proposal" | "Magang dan kegiatan" | "Tugas akhir" | "Teknis" | "Pendidikan dan kesehatan";

export type GalleryItem = {
  id: string;
  name: string;
  /** Kapan template ini dipakai. */
  detail: string;
  group: TemplateGroup;
  type: ReportType;
  doc?: CapstoneDoc;
  /** Nama di sampul. Kosong berarti nama bawaan jenis laporannya. */
  label?: string;
  note?: string;
  format?: Partial<Draft["format"]>;
  front?: Partial<Draft["front_matter"]>;
  chapters?: () => Chapter[];
  /** Kata lain yang mungkin dicari. */
  words?: string;
};

type Role = Chapter["role"];
type Entry =
  | string
  | [title: string, first: BlockType, role?: Section["role"]]
  | { title: string; ready: string };

/** Bab dengan daftar subbabnya. Subbab biasa cukup ditulis judulnya. */
export function chapter(title: string, role: Role, ...entries: Entry[]): Chapter {
  return newChapter(
    title,
    role,
    entries.length
      ? entries.map((entry) =>
          typeof entry === "string"
            ? newSection(entry)
            : Array.isArray(entry)
              ? newSection(entry[0], entry[2] ?? "body", entry[1])
              : { ...newSection(entry.title), blocks: [blankTable(entry.ready)] },
        )
      : undefined,
  );
}

export const list = (title: string): Entry => [title, "list"];
/** Tabel dengan judul kolom yang sudah siap, dari daftar tabel siap pakai. */
export const table = (title: string, ready?: string): Entry =>
  ready ? { title, ready } : [title, "table"];
/** Lampiran yang biasa menyertai laporan ini. */
export const appendix = (title: string) => newChapter(title, "appendix");
export const figure = (title: string): Entry => [title, "figure"];
export const background: Entry = ["Latar Belakang", "paragraph", "background"];
export const goals: Entry = ["Tujuan", "list", "objective"];
export const problems: Entry = ["Rumusan Masalah", "list", "problem"];

export const closing = (title = "Penutup") =>
  chapter(title, "closing", ["Kesimpulan", "list", "conclusion"], ["Saran", "list", "suggestion"]);

export const LISTS = { list_of_figures: true, list_of_tables: true };
export const COMMON =
  "Susunan ini yang umum dipakai, bukan aturan resmi kampus. Kalau dosen atau panitia punya format sendiri, ikuti itu.";
