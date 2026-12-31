import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyDraft, newChapter, newSection } from "./draft.ts";
import { chapterHeading, numberChapters, referencesTitle, sectionNumbers } from "./headings.ts";

const format = (chapter_style: "bab" | "bab_angka" | "angka") => ({ chapter_style });

test("nomor bab mengikuti gaya yang dipilih", () => {
  assert.deepEqual(chapterHeading(format("bab"), "2", "Dasar Teori"), ["BAB II", "DASAR TEORI"]);
  assert.deepEqual(chapterHeading(format("bab_angka"), "2", "Dasar"), ["BAB 2", "DASAR"]);
  assert.deepEqual(chapterHeading(format("angka"), "2", "Dasar"), ["2", "Dasar"]);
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
  const numbers = sectionNumbers(chapter, "1");
  assert.deepEqual(
    chapter.sections.map((section) => numbers[section.id]?.number),
    ["1.1", "1.2", "1.2.1", "1.2.2", undefined, "1.3"],
  );
});

test("lampiran bernomor huruf dan selalu di belakang", () => {
  const chapters = [newChapter("Data", "appendix"), newChapter("Satu"), newChapter("Kode", "appendix")];
  assert.deepEqual(
    numberChapters(chapters).map(({ number, chapter }) => [number, chapter.title]),
    [["1", "Satu"], ["A", "Data"], ["B", "Kode"]],
  );
  assert.deepEqual(chapterHeading(format("bab"), "A", "Data"), ["LAMPIRAN A", "DATA"]);
  assert.deepEqual(chapterHeading(format("angka"), "B", "Data"), ["Lampiran B.", "Data"]);
  assert.equal(chapters[0].in_slides, false);
});

test("daftar pustaka dokumen CD ikut bernomor", () => {
  const draft = emptyDraft();
  assert.deepEqual(referencesTitle(draft), ["", "DAFTAR PUSTAKA"]);
  draft.identity.doc_type = "capstone";
  draft.format.chapter_style = "angka";
  draft.chapters.push(newChapter("Data", "appendix"));
  assert.deepEqual(referencesTitle(draft), ["6", "Daftar Pustaka"]);
});
