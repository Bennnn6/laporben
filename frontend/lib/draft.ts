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
      supervisor_id: "",
      field_supervisor: "",
      field_supervisor_id: "",
      period: "",
      year: new Date().getFullYear(),
      logo: null,
    },
    format: {
      guideline: "umum",
      margin: "4-3-3-3",
      font: "times",
      spacing: 1.5,
      citation_style: "ieee",
    },
    front_matter: {
      approval: false,
      abstract: "",
      preface: "",
      list_of_figures: false,
      list_of_tables: false,
    },
    slides: { theme: "akademik", accent: null },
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

/** Lengkapi draf yang disimpan sebelum ada kolom baru. */
export function completeDraft(saved: Partial<Draft>): Draft {
  const empty = emptyDraft();
  return {
    identity: { ...empty.identity, ...saved.identity },
    format: { ...empty.format, ...saved.format },
    front_matter: { ...empty.front_matter, ...saved.front_matter },
    slides: { ...empty.slides, ...saved.slides },
    chapters: saved.chapters?.length ? saved.chapters : empty.chapters,
    references: saved.references ?? [],
  };
}

/** Susunan bab dari Buku Panduan Kerja Praktik FTE Universitas Telkom 2022. */
export function internshipChapters(): Chapter[] {
  return [
    newChapter("Pendahuluan", "intro", [
      newSection("Latar Belakang Penugasan", "background"),
      newSection("Lingkup Penugasan"),
      newSection("Target Pemecahan Masalah", "body", "list"),
      newSection("Metode Pelaksanaan"),
      newSection("Rencana dan Penjadwalan Kerja", "body", "table"),
      newSection("Ringkasan Sistematika Laporan"),
    ]),
    {
      ...newChapter("Profil Institusi Kerja Praktik", "other", [
        newSection("Profil Perusahaan"),
        newSection("Struktur Organisasi", "body", "figure"),
        newSection("Lokasi dan Unit Pelaksanaan Kerja"),
      ]),
      in_slides: false,
    },
    newChapter("Kegiatan Kerja Praktik dan Pembahasan Kritis", "result", [
      newSection("Skematik Umum Sistem"),
      newSection("Kegiatan dan Hasil"),
      newSection("Pembahasan Kritis"),
    ]),
    newChapter("Simpulan dan Saran", "closing", [
      newSection("Simpulan", "conclusion", "list"),
      newSection("Saran", "suggestion", "list"),
    ]),
  ];
}

export function hasWriting(draft: Draft): boolean {
  return draft.chapters.some((chapter) => chapter.sections.some((s) => s.blocks.some(isFilled)));
}

/** Pedoman KP ikut mengatur format, halaman awal, dan bab selama babnya masih kosong. */
export function applyGuideline(draft: Draft, guideline: Draft["format"]["guideline"]): void {
  draft.format.guideline = guideline;
  if (guideline !== "telu_fte") return;
  changeDocType(draft, "magang");
  Object.assign(draft.format, {
    margin: "4-3-3-3",
    font: "times",
    spacing: 1.5,
    citation_style: "ieee",
  });
  Object.assign(draft.front_matter, {
    approval: true,
    list_of_figures: true,
    list_of_tables: true,
  });
  if (!hasWriting(draft)) draft.chapters = internshipChapters();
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
    hasWriting(draft)
  );
}
