import { roman, upper } from "./text.ts";
import type { Chapter, Draft, ReportFormat } from "./types.ts";

/** Bab bernomor angka, lalu lampiran bernomor huruf. Sama dengan number_chapters di backend. */
export function numberChapters(chapters: Chapter[]): { number: string; chapter: Chapter }[] {
  const main = chapters.filter((chapter) => chapter.role !== "appendix");
  const extra = chapters.filter((chapter) => chapter.role === "appendix");
  return [
    ...main.map((chapter, index) => ({ number: String(index + 1), chapter })),
    ...extra.map((chapter, index) => ({ number: String.fromCharCode(65 + index), chapter })),
  ];
}

export const isAppendix = (number: string) => /^[A-Z]$/.test(number);

/** Di dokumen CD, daftar pustaka ikut bernomor seperti bab. Sama dengan references_title di backend. */
export function referencesTitle({ format, identity, chapters }: Draft): [number: string, title: string] {
  if (format.chapter_style !== "angka") return ["", "DAFTAR PUSTAKA"];
  const document = identity.doc_type === "capstone" && identity.capstone_doc !== "buku";
  const main = chapters.filter((chapter) => chapter.role !== "appendix");
  return [document ? String(main.length + 1) : "", "Daftar Pustaka"];
}

/** Sama dengan chapter_heading di backend/app/core/numbering.py. */
export function chapterHeading(
  { chapter_style: style }: Pick<ReportFormat, "chapter_style">,
  number: string,
  title: string,
): [label: string, title: string] {
  if (isAppendix(number))
    return style === "angka" ? [`Lampiran ${number}.`, title] : [`LAMPIRAN ${number}`, upper(title)];
  if (style === "angka") return [number, title];
  return [`BAB ${style === "bab_angka" ? number : roman(Number(number))}`, upper(title)];
}

export type SectionNumber = { level: 2 | 3; number: string };

/** Sama dengan number_sections di backend. Sub-subbab tanpa induk naik menjadi subbab. */
export function sectionNumbers(chapter: Chapter, number: string): Record<string, SectionNumber> {
  const result: Record<string, SectionNumber> = {};
  let second = 0;
  let third = 0;
  for (const section of chapter.sections) {
    if (!section.title.trim()) continue;
    if (section.level === 3 && second) {
      third += 1;
      result[section.id] = { level: 3, number: `${number}.${second}.${third}` };
    } else {
      second += 1;
      third = 0;
      result[section.id] = { level: 2, number: `${number}.${second}` };
    }
  }
  return result;
}
