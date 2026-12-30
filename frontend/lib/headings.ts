import { roman, upper } from "./text.ts";
import type { Chapter, ReportFormat } from "./types.ts";

/** Sama dengan chapter_heading di backend/app/core/numbering.py. */
export function chapterHeading(
  { chapter_style: style }: Pick<ReportFormat, "chapter_style">,
  number: number,
  title: string,
): [label: string, title: string] {
  if (style === "angka") return [String(number), title];
  return [`BAB ${style === "bab_angka" ? number : roman(number)}`, upper(title)];
}

export type SectionNumber = { level: 2 | 3; number: string };

/** Sama dengan number_sections di backend. Sub-subbab tanpa induk naik menjadi subbab. */
export function sectionNumbers(chapter: Chapter, number: number): Record<string, SectionNumber> {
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
