import { newReference } from "./draft.ts";
import type { Reference } from "./types.ts";

/** Bagian data Crossref yang dipakai. Semuanya bisa kosong. */
export type Work = {
  DOI?: string;
  type?: string;
  title?: string[];
  author?: { given?: string; family?: string; name?: string }[];
  issued?: { "date-parts"?: (number | null)[][] };
  "container-title"?: string[];
  publisher?: string;
  volume?: string;
  issue?: string;
  page?: string;
};

const DOI = /10\.\d{4,9}\/[^\s"<>]+/;
const API = "https://api.crossref.org/works";

export function findDoi(text: string): string | undefined {
  return DOI.exec(text)?.[0].replace(/[.,;)]+$/, "");
}

const clean = (text = "") =>
  text
    .replace(/<[^>]+>/g, "")
    .replaceAll("&amp;", "&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);

function typeOf(type = ""): Reference["type"] {
  if (type.startsWith("proceedings")) return "conference";
  if (/book|monograph|dissertation|report/.test(type)) return "book";
  return "journal";
}

/** Ubah hasil Crossref menjadi entri pustaka. */
export function toReference(work: Work, existing: Reference[]): Reference {
  const type = typeOf(work.type);
  return {
    ...newReference(existing),
    type,
    title: clean(work.title?.[0]),
    authors: (work.author ?? [])
      .map(({ given, family, name }) => clean(name ?? [given, family].filter(Boolean).join(" ")))
      .filter(Boolean)
      .slice(0, 20),
    year: String(work.issued?.["date-parts"]?.[0]?.[0] ?? ""),
    container: clean(type === "book" ? work.publisher : work["container-title"]?.[0]),
    volume: clean(work.volume),
    issue: clean(work.issue),
    pages: clean(work.page),
    url: work.DOI ? `https://doi.org/${work.DOI}` : "",
  };
}

/** Cari pustaka menurut DOI atau judul. Data dari Crossref, gratis dan tanpa akun. */
export async function searchWorks(query: string, signal?: AbortSignal): Promise<Work[]> {
  const doi = findDoi(query);
  const url = doi
    ? `${API}/${encodeURIComponent(doi)}`
    : `${API}?${new URLSearchParams({
        "query.bibliographic": query.trim(),
        rows: "6",
        select: "DOI,type,title,author,issued,container-title,publisher,volume,issue,page",
      })}`;
  const response = await fetch(url, { signal });
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`Crossref ${response.status}`);
  const { message } = await response.json();
  const works: Work[] = doi ? [message] : (message.items ?? []);
  return works.filter((work) => work.title?.[0]);
}
