import { blockTexts, isFilled } from "./draft.ts";
import { markers } from "./text.ts";
import type { Draft } from "./types.ts";

export type Step = "identitas" | "format" | "isi" | "pustaka" | "desain" | "unduh";
export type Issue = { message: string; step: Step; target?: string; blocking: boolean };

export function findIssues(draft: Draft): Issue[] {
  const issues: Issue[] = [];
  const add = (message: string, step: Step, target?: string, blocking = false) =>
    issues.push({ message, step, target, blocking });

  if (!draft.identity.title.trim()) add("Judul belum diisi", "identitas", "judul", true);
  if (!draft.identity.author.trim()) add("Nama belum diisi", "identitas", "nama", true);

  const keys = new Set(draft.references.map((reference) => reference.key));
  const blocks = draft.chapters.flatMap((c) => c.sections.flatMap((s) => s.blocks));
  const assets = new Set(blocks.filter((b) => b.type === "figure" || b.type === "table").map((b) => b.id));
  const cited = new Set<string>();

  draft.chapters.forEach((chapter, index) => {
    if (!chapter.title.trim()) add(`Bab ${index + 1} belum punya judul`, "isi", chapter.id, true);
    for (const section of chapter.sections) {
      const name = section.title || chapter.title || `Bab ${index + 1}`;
      if (!section.blocks.some(isFilled)) add(`${name} masih kosong`, "isi", section.blocks[0]?.id ?? section.id);
      for (const block of section.blocks) {
        if (block.type === "figure" && !block.image) add(`Gambar di ${name} belum diunggah`, "isi", block.id);
        if (block.type === "figure" || (block.type === "table" && isFilled(block))) {
          const kind = block.type === "figure" ? "Gambar" : "Tabel";
          if (!block.caption.trim()) add(`${kind} di ${name} belum punya keterangan`, "isi", block.id);
        }
        const found = blockTexts(block).map(markers);
        const citations = found.flatMap((item) => item.citations);
        citations.forEach((key) => cited.add(key));
        if (citations.some((key) => !keys.has(key)))
          add(`${name} merujuk pustaka yang sudah tidak ada`, "isi", block.id);
        if (found.some((item) => item.assets.some((id) => !assets.has(id))))
          add(`${name} merujuk gambar atau tabel yang sudah tidak ada`, "isi", block.id);
      }
    }
  });

  draft.references.forEach((reference, index) => {
    if (!reference.title.trim())
      add(`Pustaka ${index + 1} belum punya judul`, "pustaka", reference.key, true);
    else if (!cited.has(reference.key))
      add(`“${reference.title}” belum disitasi di teks`, "pustaka", reference.key);
  });
  return issues;
}
