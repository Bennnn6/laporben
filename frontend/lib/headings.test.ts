import assert from "node:assert/strict";
import { test } from "node:test";
import { newChapter, newSection } from "./draft.ts";
import { chapterHeading, sectionNumbers } from "./headings.ts";

const format = (chapter_style: "bab" | "bab_angka" | "angka") => ({ chapter_style });

test("nomor bab mengikuti gaya yang dipilih", () => {
  assert.deepEqual(chapterHeading(format("bab"), 2, "Dasar Teori"), ["BAB II", "DASAR TEORI"]);
  assert.deepEqual(chapterHeading(format("bab_angka"), 2, "Dasar"), ["BAB 2", "DASAR"]);
  assert.deepEqual(chapterHeading(format("angka"), 2, "Dasar"), ["2", "Dasar"]);
});

test("sub-subbab bernomor di bawah induknya", () => {
  const deep = (title: string) => ({ ...newSection(title), level: 3 as const });
  const chapter = newChapter("Masalah", "intro", [
    deep("Tanpa induk"),
    newSection("Analisis"),
    deep("Aspek Ekonomi"),
    deep("Aspek Lain"),
    newSection(""),
    newSection("Kebutuhan"),
  ]);
  const numbers = sectionNumbers(chapter, 1);
  assert.deepEqual(
    chapter.sections.map((section) => numbers[section.id]?.number),
    ["1.1", "1.2", "1.2.1", "1.2.2", undefined, "1.3"],
  );
});
