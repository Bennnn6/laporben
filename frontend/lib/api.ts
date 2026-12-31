import { withoutBlanks } from "./draft.ts";
import type { DesignSample, Draft, PageNumbers, Preview } from "./types.ts";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

/** Batas badan permintaan Vercel Functions adalah 4,5 MB. Sisakan sedikit ruang. */
const MAX_REQUEST_BYTES = 4_300_000;
/** Teks base64 menyusut kira-kira seperempat setelah dikompresi. */
export const MAX_DRAFT_BYTES = 5_200_000;

export type FileKind = "docx" | "pptx";
export type ApiError = { path: string; message: string };

export class ExportError extends Error {
  constructor(readonly errors: ApiError[]) {
    super(errors.map((error) => error.message).join(". "));
  }
}

function post(path: string, body: BodyInit, signal?: AbortSignal, packed = false) {
  return fetch(`${API_URL}/api/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(packed && { "Content-Encoding": "gzip" }),
    },
    body,
    signal,
  });
}

/** Awal file gambar sudah memuat ukurannya. */
const imageHead = (image: string | null) => image && image.slice(0, 4_000);

/** Pratinjau tidak butuh isi gambar. Judul dan nama yang kosong diberi contoh supaya tempatnya terlihat. */
function forPreview(source: Draft, withSlides: boolean, withSizes = false): Draft {
  const draft = withoutBlanks(source);
  return {
    ...draft,
    slides: { ...draft.slides, enabled: withSlides },
    identity: {
      ...draft.identity,
      title: draft.identity.title.trim() || "Judul laporan",
      author: draft.identity.author.trim() || "Nama",
      logo: draft.identity.logo ? "ada" : null,
      footer_image: withSizes ? imageHead(draft.identity.footer_image) : null,
    },
    chapters: draft.chapters.map((chapter) => ({
      ...chapter,
      sections: chapter.sections.map((section) => ({
        ...section,
        blocks: section.blocks.map((block) =>
          block.type === "figure"
            ? { ...block, image: withSizes ? imageHead(block.image) : block.image ? "ada" : null }
            : block,
        ),
      })),
    })),
  };
}

export async function fetchPreview(
  draft: Draft,
  withSlides: boolean,
  signal: AbortSignal,
): Promise<Preview> {
  const response = await post("preview", JSON.stringify(forPreview(draft, withSlides)), signal);
  if (!response.ok) throw new Error(`Pratinjau gagal: ${response.status}`);
  return response.json();
}

/** Nomor halaman seperti di file Word. */
export async function fetchPages(draft: Draft, signal: AbortSignal): Promise<PageNumbers> {
  const response = await post("pages", JSON.stringify(forPreview(draft, false, true)), signal);
  if (!response.ok) throw new Error(`Nomor halaman gagal dihitung: ${response.status}`);
  return response.json();
}

export async function fetchDesigns(draft: Draft, signal: AbortSignal): Promise<DesignSample[]> {
  const response = await post("designs", JSON.stringify(forPreview(draft, true)), signal);
  if (!response.ok) throw new Error(`Desain gagal dimuat: ${response.status}`);
  return response.json();
}

export function requestSize(draft: Draft): number {
  return new Blob([JSON.stringify(draft)]).size;
}

export async function downloadFile(draft: Draft, kind: FileKind): Promise<void> {
  const text = JSON.stringify(withoutBlanks(draft));
  let body: BodyInit = text;
  let size = new Blob([text]).size;
  const packed = size > MAX_REQUEST_BYTES;
  if (packed) {
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
    const blob = await new Response(stream).blob();
    body = blob;
    size = blob.size;
  }
  if (size > MAX_REQUEST_BYTES) {
    throw new ExportError([
      { path: "", message: "Total gambar terlalu besar. Hapus atau perkecil beberapa gambar" },
    ]);
  }
  let response: Response;
  try {
    response = await post(`export/${kind}`, body, undefined, packed);
  } catch {
    throw new ExportError([
      { path: "", message: "Server tidak merespons. Periksa koneksi, lalu coba lagi" },
    ]);
  }
  if (response.status === 422) throw new ExportError((await response.json()).errors);
  if (!response.ok) {
    throw new ExportError([{ path: "", message: "File gagal dibuat. Coba lagi sebentar lagi" }]);
  }
  const name = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1];
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = name ?? `LaporBen.${kind}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
