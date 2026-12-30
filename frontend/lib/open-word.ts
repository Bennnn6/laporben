import { MAX_DRAFT_BYTES, requestSize } from "./api";
import { emptyDraft } from "./draft";
import { compressImage } from "./images";
import type { Draft } from "./types";
import { draftFromWord } from "./word-draft";
import { readWord, type ParseXml, type WordImage } from "./word";

export type Opened = { draft: Draft; notes: string[]; pictures: number };

const TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  bmp: "image/bmp",
  webp: "image/webp",
};

const parseXml: ParseXml = (xml) =>
  new DOMParser().parseFromString(xml, "application/xml") as unknown as ReturnType<ParseXml>;

const toBlob = ({ name, bytes }: WordImage) =>
  new Blob([new Uint8Array(bytes)], {
    type: TYPES[name.split(".").at(-1)?.toLowerCase() ?? ""] ?? "",
  });

/** Buka file Word sebagai draf baru. Semuanya berjalan di browser. */
export async function openWord(file: File): Promise<Opened> {
  if (/\.doc$/i.test(file.name))
    throw new Error("Ini format Word lama (.doc). Buka di Word, lalu simpan sebagai .docx.");
  const opened = draftFromWord(
    readWord(new Uint8Array(await file.arrayBuffer()), parseXml),
    emptyDraft(),
  );
  const { draft, logo, pictures, notes } = opened;
  const figures = new Map(
    draft.chapters
      .flatMap((chapter) => chapter.sections.flatMap((section) => section.blocks))
      .flatMap((block) => (block.type === "figure" ? [[block.id, block] as const] : [])),
  );

  let unread = 0;
  // Laporan dengan banyak gambar dikecilkan bertahap sampai muat dikirim.
  for (const options of [{}, { maxSide: 1300, photo: true }, { maxSide: 850, photo: true }]) {
    unread = 0;
    draft.identity.logo = logo && (await compressImage(toBlob(logo)).catch(() => null));
    for (const { blockId, files } of pictures) {
      const figure = figures.get(blockId);
      if (!figure || !files.length) continue;
      figure.image = await compressImage(files.map(toBlob), options).catch(() => null);
      if (!figure.image) unread += 1;
    }
    if (requestSize(draft) <= MAX_DRAFT_BYTES) break;
  }

  const missing = [...figures.values()].filter((figure) => !figure.image).length;
  if (missing)
    notes.push(
      `${missing} gambar tidak bisa diambil${unread ? " karena formatnya khusus Word" : ""}, misalnya diagram dari Shapes. Unggah tangkapan layarnya di blok gambar yang kosong.`,
    );
  return { draft, notes, pictures: figures.size - missing };
}
