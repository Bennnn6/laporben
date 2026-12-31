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
      return { type, id: newId("gambar"), caption: "", source: "", image: null, drawing: null };
    case "equation":
      return { type, id: newId("rumus"), text: "", numbered: true };
    case "table":
      return {
        type,
        id: newId("tabel"),
        caption: "",
        source: "",
        headers: ["", ""],
        rows: [
          ["", ""],
          ["", ""],
        ],
      };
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
  return { id: newId("bab"), role, title, in_slides: role !== "theory" && role !== "appendix", sections };
}

export function newReference(existing: Reference[]): Reference {
  let number = existing.length + 1;
  while (existing.some((reference) => reference.key === `pustaka-${number}`)) number += 1;
  return {
    key: `pustaka-${number}`,
    type: "book",
    text: "",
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
      doc_label: "",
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
  sections: chapter.sections.map((section) => ({
    ...section,
    level: section.level ?? 2,
    blocks: section.blocks.map((block) =>
      block.type === "figure"
        ? { ...block, source: block.source ?? "", drawing: block.drawing ?? null }
        : block.type === "table"
          ? { ...block, source: block.source ?? "" }
        : block.type === "equation"
          ? { ...block, numbered: block.numbered ?? true }
          : block,
    ),
  })),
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
    references: (saved.references ?? []).map((item) => ({ ...item, text: item.text ?? "" })),
  };
}

/** Tugas besar Telkom memakai tata letak laporan kuliah. Sama dengan is_coursework di server. */
export const isCoursework = ({ format, identity }: Draft) =>
  format.guideline === "telkom" && identity.doc_type === "tugas_besar";

export function hasWriting(draft: Draft): boolean {
  return draft.chapters.some((chapter) => chapter.sections.some((s) => s.blocks.some(isFilled)));
}

export function blockTexts(block: Block): string[] {
  if (block.type === "paragraph") return [block.text];
  if (block.type === "list") return block.items;
  // Tanda di dalam rumus bukan sitasi.
  if (block.type === "equation") return [];
  if (block.type === "table")
    return [block.caption, ...block.headers, ...block.rows.flat(), block.source];
  return [block.caption, block.source];
}

export function isFilled(block: Block): boolean {
  if (block.type === "figure") return Boolean(block.image);
  if (block.type === "equation") return Boolean(block.text.trim());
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

/** Sama dengan Identity.lecturer_role di backend/app/schema.py. */
export const lecturerRole = ({ doc_type, doc_label }: Draft["identity"]) =>
  doc_type === "magang" || /kegiatan|masyarakat|kreativitas|tugas akhir/i.test(doc_label)
    ? "Dosen Pembimbing"
    : "Dosen Pengampu";

/** Lampiran dari template yang dibiarkan kosong di ujung laporan tidak dicetak. */
export function printedChapters(chapters: Chapter[]): Chapter[] {
  const isEmpty = (chapter: Chapter) => !chapter.sections.some((s) => s.blocks.some(isFilled));
  const appendices = chapters.filter((chapter) => chapter.role === "appendix");
  const kept = appendices.slice(0, appendices.findLastIndex((chapter) => !isEmpty(chapter)) + 1);
  return chapters.filter((chapter) => chapter.role !== "appendix" || kept.includes(chapter));
}

/** Gambar dan tabel dari template yang belum disentuh tidak dicetak dan tidak memakan nomor. */
export function withoutBlanks(draft: Draft): Draft {
  const text = JSON.stringify(draft.chapters);
  // Judul kolom dari template belum dihitung sebagai isi.
  const isBlank = (block: Block) =>
    (block.type === "figure" || block.type === "table") &&
    !isFilled(block) &&
    !block.caption.trim() &&
    !block.source.trim() &&
    !text.includes(`[#${block.id}]`);
  return {
    ...draft,
    chapters: printedChapters(draft.chapters).map((chapter) => ({
      ...chapter,
      sections: chapter.sections.map((section) => ({
        ...section,
        blocks: section.blocks.filter((block) => !isBlank(block)),
      })),
    })),
  };
}
