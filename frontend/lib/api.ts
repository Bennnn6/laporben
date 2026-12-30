import type { DesignSample, Draft, Preview } from "./types.ts";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

/** Batas badan permintaan Vercel Functions adalah 4,5 MB. Sisakan sedikit ruang. */
export const MAX_REQUEST_BYTES = 4_300_000;

export type FileKind = "docx" | "pptx";
export type ApiError = { path: string; message: string };

export class ExportError extends Error {
  constructor(readonly errors: ApiError[]) {
    super(errors.map((error) => error.message).join(". "));
  }
}

function post(path: string, body: string, signal?: AbortSignal) {
  return fetch(`${API_URL}/api/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    signal,
  });
}

/** Pratinjau tidak butuh isi gambar. Judul dan nama yang kosong diberi contoh supaya tempatnya terlihat. */
function forPreview(draft: Draft, withSlides: boolean): Draft {
  return {
    ...draft,
    slides: { ...draft.slides, enabled: withSlides },
    identity: {
      ...draft.identity,
      title: draft.identity.title.trim() || "Judul laporan",
      author: draft.identity.author.trim() || "Nama",
      logo: draft.identity.logo ? "ada" : null,
      footer_image: null,
    },
    chapters: draft.chapters.map((chapter) => ({
      ...chapter,
      sections: chapter.sections.map((section) => ({
        ...section,
        blocks: section.blocks.map((block) =>
          block.type === "figure" ? { ...block, image: block.image ? "ada" : null } : block,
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

export async function fetchDesigns(draft: Draft, signal: AbortSignal): Promise<DesignSample[]> {
  const response = await post("designs", JSON.stringify(forPreview(draft, true)), signal);
  if (!response.ok) throw new Error(`Desain gagal dimuat: ${response.status}`);
  return response.json();
}

export function requestSize(draft: Draft): number {
  return new Blob([JSON.stringify(draft)]).size;
}

export async function downloadFile(draft: Draft, kind: FileKind): Promise<void> {
  if (requestSize(draft) > MAX_REQUEST_BYTES) {
    throw new ExportError([
      { path: "", message: "Total gambar terlalu besar. Hapus atau perkecil beberapa gambar" },
    ]);
  }
  let response: Response;
  try {
    response = await post(`export/${kind}`, JSON.stringify(draft));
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
