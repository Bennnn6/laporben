import { del, get, set, update } from "idb-keyval";
import { completeDraft } from "./draft.ts";
import { splitLines } from "./paper.ts";
import type { Draft } from "./types.ts";

/** Rak berisi semua laporan yang tersimpan di browser ini. */
export type Shelved = {
  id: string;
  title: string;
  kind: string;
  updated: number;
  /** Belum disentuh sejak dibuka dari contoh atau template, jadi tidak ditampilkan. */
  untouched?: boolean;
};

const SHELF = "laporben-rak";
const ACTIVE = "laporben-aktif";
const OLD_DRAFT = "laporben-draf";
const draftKey = (id: string) => `laporben-draf:${id}`;

export const newReportId = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Versi sebelumnya hanya menyimpan satu draf. */
async function adoptOldDraft(): Promise<void> {
  const old = await get<Partial<Draft>>(OLD_DRAFT);
  if (!old) return;
  await saveReport("lama", splitLines(completeDraft(old)), { kind: "Laporan" });
  await set(ACTIVE, "lama");
  await del(OLD_DRAFT);
}

export async function listReports(): Promise<Shelved[]> {
  await adoptOldDraft();
  const shelf = (await get<Shelved[]>(SHELF)) ?? [];
  return shelf.filter((item) => !item.untouched).sort((a, b) => b.updated - a.updated);
}

export async function readReport(id: string): Promise<Draft | undefined> {
  const saved = await get<Partial<Draft>>(draftKey(id));
  return saved && splitLines(completeDraft(saved));
}

/** Laporan yang terakhir dibuka. */
export async function readActive(): Promise<{ id: string; draft: Draft } | undefined> {
  await adoptOldDraft();
  const id = await get<string>(ACTIVE);
  const draft = id && (await readReport(id));
  return id && draft ? { id, draft } : undefined;
}

export async function saveReport(
  id: string,
  draft: Draft,
  { kind, untouched }: { kind: string; untouched?: boolean },
): Promise<void> {
  await set(draftKey(id), draft);
  const title = draft.identity.title.replaceAll("*", "").trim();
  await update<Shelved[]>(SHELF, (shelf = []) => [
    ...shelf.filter((item) => item.id !== id),
    { id, title, kind, updated: Date.now(), untouched },
  ]);
  await set(ACTIVE, id);
}

export async function removeReport(id: string): Promise<void> {
  await update<Shelved[]>(SHELF, (shelf = []) => shelf.filter((item) => item.id !== id));
  await del(draftKey(id));
}

/** Contoh dan template yang dibuka lalu ditinggalkan tidak menumpuk. */
export async function sweepUntouched(keep: string): Promise<void> {
  const shelf = (await get<Shelved[]>(SHELF)) ?? [];
  for (const item of shelf) if (item.untouched && item.id !== keep) await removeReport(item.id);
}

const BACKUP = "laporben";

/** File kecil untuk melanjutkan laporan di perangkat lain atau membaginya ke anggota kelompok. */
export function toBackup(draft: Draft): Blob {
  return new Blob([JSON.stringify({ app: BACKUP, draft })], { type: "application/json" });
}

export function fromBackup(text: string): Draft {
  let found: { app?: string; draft?: Partial<Draft> };
  try {
    found = JSON.parse(text);
  } catch {
    throw new Error("File ini rusak atau bukan file draf LaporBen.");
  }
  if (found?.app !== BACKUP || !found.draft?.identity || !Array.isArray(found.draft.chapters))
    throw new Error("File ini bukan file draf LaporBen.");
  return splitLines(completeDraft(found.draft));
}
