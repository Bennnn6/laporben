import type { Block, BlockType, Chapter, Draft, Identity, Reference, Section } from "./types.ts";

type DocType = Identity["doc_type"];

export const DOC_TYPES: Record<DocType, string> = {
  praktikum: "Laporan Praktikum",
  makalah: "Makalah",
  magang: "Laporan Magang",
};

const CHAPTER_TITLES: Record<DocType, Partial<Record<Chapter["role"], string>>> = {
  praktikum: { theory: "Dasar Teori", method: "Langkah Kerja" },
  makalah: { theory: "Tinjauan Pustaka", method: "Metodologi" },
  magang: { theory: "Tinjauan Pustaka", method: "Metodologi Pelaksanaan" },
};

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
  return { id: newId("sub"), title, role, blocks: [newBlock(first)], slide_points: null };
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

export function emptyDraft(): Draft {
  const titles = CHAPTER_TITLES.praktikum;
  return {
    identity: {
      title: "",
      doc_type: "praktikum",
      course: "",
      author: "",
      student_id: "",
      study_program: "",
      faculty: "",
      university: "",
      supervisor: "",
      year: new Date().getFullYear(),
      logo: null,
    },
    format: { margin: "4-3-3-3", font: "times", spacing: 1.5, citation_style: "ieee" },
    chapters: [
      newChapter("Pendahuluan", "intro", [
        newSection("Latar Belakang", "background"),
        newSection("Rumusan Masalah", "problem", "list"),
        newSection("Tujuan", "objective", "list"),
      ]),
      newChapter(titles.theory!, "theory"),
      newChapter(titles.method!, "method", [
        newSection("Alat dan Bahan"),
        newSection("Prosedur", "body", "list"),
      ]),
      newChapter("Hasil dan Pembahasan", "result", [
        newSection("Hasil"),
        newSection("Pembahasan"),
      ]),
      newChapter("Penutup", "closing", [
        newSection("Kesimpulan", "conclusion"),
        newSection("Saran", "suggestion"),
      ]),
    ],
    references: [],
  };
}

/** Ganti jenis dokumen. Judul bab bawaan ikut menyesuaikan, judul buatan pengguna tidak. */
export function changeDocType(draft: Draft, next: DocType): void {
  const before = CHAPTER_TITLES[draft.identity.doc_type];
  for (const chapter of draft.chapters) {
    if (before[chapter.role] && chapter.title === before[chapter.role]) {
      chapter.title = CHAPTER_TITLES[next][chapter.role] ?? chapter.title;
    }
  }
  draft.identity.doc_type = next;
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
    draft.chapters.some((chapter) => chapter.sections.some((s) => s.blocks.some(isFilled)))
  );
}
