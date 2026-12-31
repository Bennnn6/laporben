import { findIssues, type StepId } from "./checks.ts";
import { hasWriting, newBlock, newChapter, newSection } from "./draft.ts";
import type { BlockOf, Draft } from "./types.ts";

export type Step = {
  id: StepId;
  label: string;
  /** Banyaknya yang masih kurang di langkah ini. */
  left: number;
  done: boolean;
};

/** Empat langkah dari data diri sampai unduhan. Urutannya saran, bukan kunci. */
export function stepsOf(draft: Draft): Step[] {
  const issues = findIssues(draft);
  const left = (step: StepId) => issues.filter((issue) => issue.step === step).length;
  const blocking = issues.filter((issue) => issue.blocking).length;
  const [identity, content, figures] = [left("identitas"), left("isi"), left("gambar")];
  return [
    { id: "identitas", label: "Identitas", left: identity, done: !identity },
    { id: "isi", label: "Isi laporan", left: content, done: !content && hasWriting(draft) },
    {
      id: "gambar",
      label: "Gambar",
      left: figures,
      done: !figures && figuresOf(draft).some(({ block }) => block.image),
    },
    { id: "unduh", label: "Format & unduh", left: blocking, done: !blocking },
  ];
}

export type FigureSpot = { block: BlockOf<"figure">; place: string };

/** Semua gambar menurut urutannya di laporan, beserta bab tempatnya. */
export function figuresOf(draft: Draft): FigureSpot[] {
  return draft.chapters.flatMap((chapter) =>
    chapter.sections.flatMap((section) =>
      section.blocks.flatMap((block) =>
        block.type === "figure" ? [{ block, place: chapter.title || "Tanpa judul" }] : [],
      ),
    ),
  );
}

/**
 * Taruh gambar di lampiran terakhir, atau buat lampiran baru kalau belum ada.
 * Mengembalikan tempat keterangan gambar pertama supaya bisa langsung diketik.
 */
export function addToAppendix(draft: Draft, images: string[]): string {
  let chapter = draft.chapters.findLast((item) => item.role === "appendix");
  if (!chapter) {
    chapter = newChapter("Dokumentasi", "appendix");
    draft.chapters.push(chapter);
  }
  if (!chapter.sections.length) chapter.sections.push(newSection(""));
  const section = chapter.sections.at(-1)!;
  const figures = images.map((image) => ({ ...(newBlock("figure") as BlockOf<"figure">), image }));
  section.blocks.push(...figures);
  return `ket:${figures[0].id}`;
}

/** Isi draf baru dengan judul dan poin yang diketik di halaman depan. */
export function withPoints(draft: Draft, title: string, text: string): void {
  draft.identity.title = title.trim();
  const points = pointsOf(text);
  if (!points.length) return;
  draft.chapters[0].sections[0].blocks = points.map((point) => {
    const block = newBlock("paragraph") as BlockOf<"paragraph">;
    return { ...block, text: point };
  });
}

/** Satu poin per baris, tanpa tanda daftar di depannya. */
export const pointsOf = (text: string): string[] =>
  text
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);
