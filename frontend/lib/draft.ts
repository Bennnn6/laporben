import type { Block, BlockType, Chapter, Draft, Reference, Section } from "./types.ts";

export function newId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 7)}`;
}

export function newBlock(type: BlockType): Block {
  switch (type) {
    case "paragraph":
      return { type, id: newId("teks"), text: "" };
    case "list":
      return { type, id: newId("daftar"), items: [""], ordered: true };
    case "figure":
      return { type, id: newId("gambar"), caption: "", image: null };
    case "table":
      return { type, id: newId("tabel"), caption: "", headers: ["", ""], rows: [["", ""], ["", ""]] };
  }
}

export function newSection(
  title: string,
  role: Section["role"] = "body",
  first: BlockType = "paragraph",
): Section {
  return { id: newId("sub"), title, level: 2, role, blocks: [newBlock(first)], slide_points: null };
}

export function newChapter(
  title: string,
  role: Chapter["role"] = "other",
  sections: Section[] = [newSection("")],
): Chapter {
  return { id: newId("bab"), role, title, in_slides: role !== "theory", sections };
}

export function newReference(existing: Reference[]): Reference {
  let number = existing.length + 1;
  while (existing.some((reference) => reference.key === `pustaka-${number}`)) number += 1;
  return {
    key: `pustaka-${number}`,
    type: "book",
    authors: [],
    organization: "",
    year: "",
    title: "",
    container: "",
    edition: "",
    volume: "",
    issue: "",
    pages: "",
    url: "",
    accessed: "",
  };
}

export const openingChapter = () =>
  newChapter("Pendahuluan", "intro", [
    newSection("Latar Belakang", "background"),
    newSection("Rumusan Masalah", "problem", "list"),
    newSection("Tujuan", "objective", "list"),
  ]);

/** Lima bab untuk laporan yang tidak punya susunan khusus. */
export function generalChapters(theory: string, method: string): Chapter[] {
  return [
    openingChapter(),
    newChapter(theory, "theory"),
    newChapter(method, "method", [
      newSection("Alat dan Bahan"),
      newSection("Prosedur", "body", "list"),
    ]),
    newChapter("Hasil dan Pembahasan", "result", [newSection("Hasil"), newSection("Pembahasan")]),
    newChapter("Penutup", "closing", [
      newSection("Kesimpulan", "conclusion"),
      newSection("Saran", "suggestion"),
    ]),
  ];
}

export function emptyDraft(): Draft {
  return {
    identity: {
      title: "",
      title_en: "",
      doc_type: "praktikum",
      capstone_doc: "CD-1",
      course: "",
      author: "",
      student_id: "",
      members: [],
      group_name: "",
      class_name: "",
      study_program: "",
      faculty: "",
      university: "",
      supervisor: "",
      supervisor_id: "",
      supervisor_2: "",
      supervisor_2_id: "",
      assistant: "",
      city: "",
      field_supervisor: "",
      field_supervisor_id: "",
      period: "",
      year: new Date().getFullYear(),
      logo: null,
      footer_image: null,
      approved_on: "",
    },
    format: {
      guideline: "umum",
      page_number: "bawah",
      chapter_style: "bab",
      margin: "4-3-3-3",
      font: "times",
      spacing: 1.5,
      citation_style: "ieee",
    },
    front_matter: {
      approval: false,
      originality: false,
      abstract: "",
      keywords: "",
      abstract_en: "",
      keywords_en: "",
      preface: "",
      thanks: "",
      contents: true,
      revisions: [],
      list_of_figures: false,
      list_of_tables: false,
    },
    slides: { enabled: true, theme: "akademik", accent: null },
    chapters: generalChapters("Dasar Teori", "Metodologi"),
    references: [],
  };
}

const withLevels = (chapter: Chapter): Chapter => ({
  ...chapter,
  sections: chapter.sections.map((section) => ({ ...section, level: section.level ?? 2 })),
});

/** Lengkapi draf yang disimpan sebelum ada kolom baru. */
export function completeDraft(saved: Partial<Draft>): Draft {
  const empty = emptyDraft();
  const format = { ...empty.format, ...saved.format };
  // Versi awal menamai pedoman KP lain dan belum menyimpan letak nomor halaman.
  if ((format.guideline as string) === "telu_fte") {
    format.guideline = "telkom";
    format.page_number = "kanan_atas";
  }
  return {
    identity: { ...empty.identity, ...saved.identity },
    format,
    front_matter: { ...empty.front_matter, ...saved.front_matter },
    slides: { ...empty.slides, ...saved.slides },
    chapters: saved.chapters?.length ? saved.chapters.map(withLevels) : empty.chapters,
    references: saved.references ?? [],
  };
}

export function hasWriting(draft: Draft): boolean {
  return draft.chapters.some((chapter) => chapter.sections.some((s) => s.blocks.some(isFilled)));
}

export function blockTexts(block: Block): string[] {
  if (block.type === "paragraph") return [block.text];
  if (block.type === "list") return block.items;
  return [block.caption];
}

export function isFilled(block: Block): boolean {
  if (block.type === "figure") return Boolean(block.image);
  if (block.type === "table") return block.rows.flat().some((cell) => cell.trim());
  return blockTexts(block).some((text) => text.trim());
}

export function hasContent(draft: Draft): boolean {
  return (
    Boolean(draft.identity.title.trim() || draft.identity.author.trim()) ||
    draft.references.length > 0 ||
    hasWriting(draft)
  );
}
