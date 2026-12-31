import { blockTexts, isFilled } from "./draft.ts";
import { markers } from "./text.ts";
import type { Draft, Section } from "./types.ts";

/** Tempat memperbaikinya: di kertas, atau di panel pustaka. */
export type Place = "kertas" | "pustaka";
export type StepId = "identitas" | "isi" | "gambar" | "unduh";
export type Issue = {
  message: string;
  place: Place;
  target?: string;
  blocking: boolean;
  /** Langkah tempat kekurangan ini dibereskan. */
  step: Exclude<StepId, "unduh">;
};

export const coverKey = (field: string) => `sampul:${field}`;

/** Tempat mulai mengetik di sebuah subbab. */
function firstKey({ id, blocks: [first] }: Section): string {
  if (!first) return id;
  if (first.type === "list") return `${first.id}:0`;
  return first.type === "table" ? `sel:${first.id}:0:0` : first.id;
}

export function findIssues(draft: Draft): Issue[] {
  const issues: Issue[] = [];
  const add = (
    message: string,
    place: Place,
    target?: string,
    blocking = false,
    step: Issue["step"] = target?.startsWith("sampul:") ? "identitas" : "isi",
  ) => issues.push({ message, place, target, blocking, step });

  if (!draft.identity.title.trim()) add("Judul belum diisi", "kertas", coverKey("title"), true);
  if (!draft.identity.author.trim()) add("Nama belum diisi", "kertas", coverKey("author"), true);

  const keys = new Set(draft.references.map((reference) => reference.key));
  const blocks = draft.chapters.flatMap((c) => c.sections.flatMap((s) => s.blocks));
  const assets = new Set(
    blocks.filter((b) => ["figure", "table", "equation"].includes(b.type)).map((b) => b.id),
  );
  const cited = new Set<string>();

  draft.chapters.forEach((chapter, index) => {
    const place = chapter.role === "appendix" ? "Lampiran" : `Bab ${index + 1}`;
    if (!chapter.title.trim()) add(`${place} belum punya judul`, "kertas", chapter.id, true);
    for (const section of chapter.sections) {
      const name = section.title || chapter.title || place;
      // Satu baris cukup untuk subbab kosong. Gambar dan tabelnya ditagih setelah mulai diisi.
      if (!section.blocks.some(isFilled)) {
        add(`${name} masih kosong`, "kertas", firstKey(section));
        continue;
      }
      for (const block of section.blocks) {
        if (block.type === "figure" && !block.image)
          add(`Gambar di ${name} belum diunggah`, "kertas", block.id, false, "gambar");
        if (block.type === "figure" || (block.type === "table" && isFilled(block))) {
          const kind = block.type === "figure" ? "Gambar" : "Tabel";
          if (!block.caption.trim())
            add(
              `${kind} di ${name} belum punya keterangan`,
              "kertas",
              `ket:${block.id}`,
              false,
              block.type === "figure" ? "gambar" : "isi",
            );
        }
        if (block.type === "equation" && !isFilled(block))
          add(`Rumus di ${name} masih kosong`, "kertas", block.id);
        const found = blockTexts(block).map(markers);
        const citations = found.flatMap((item) => item.citations);
        citations.forEach((key) => cited.add(key));
        if (citations.some((key) => !keys.has(key)))
          add(`${name} merujuk pustaka yang sudah tidak ada`, "kertas", block.id);
        if (found.some((item) => item.assets.some((id) => !assets.has(id))))
          add(`${name} merujuk gambar, tabel, atau rumus yang sudah tidak ada`, "kertas", block.id);
      }
    }
  });

  draft.references.forEach((reference, index) => {
    const manual = reference.type === "manual";
    const name = (manual ? reference.text : reference.title).replace(/\*/g, "").trim();
    if (!name)
      add(
        `Pustaka ${index + 1} ${manual ? "masih kosong" : "belum punya judul"}`,
        "pustaka",
        reference.key,
        true,
      );
    else if (!cited.has(reference.key))
      add(
        `“${name.length > 90 ? `${name.slice(0, 90)}…` : name}” belum disitasi di teks`,
        "pustaka",
        reference.key,
      );
  });
  return issues;
}

/** Berapa bagian laporan yang sudah berisi, untuk ditampilkan sebagai kemajuan. */
export function progress(draft: Draft): { done: number; total: number } {
  const parts = [
    Boolean(draft.identity.title.trim()),
    Boolean(draft.identity.author.trim()),
    ...draft.chapters.flatMap((chapter) =>
      chapter.sections.map((section) => section.blocks.some(isFilled)),
    ),
  ];
  return { done: parts.filter(Boolean).length, total: parts.length };
}
