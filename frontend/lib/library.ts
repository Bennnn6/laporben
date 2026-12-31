import { createStore, del, get, getMany, set, update } from "idb-keyval";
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

/** `revision` adalah waktu simpan terakhir, untuk mengenali perubahan dari tab lain. */
export type Stored = { draft: Draft; revision: number };

export async function readReport(id: string): Promise<Stored | undefined> {
  const [saved, shelf] = (await getMany([draftKey(id), SHELF])) as [
    Partial<Draft> | undefined,
    Shelved[] | undefined,
  ];
  if (!saved) return undefined;
  const revision = shelf?.find((item) => item.id === id)?.updated ?? 0;
  return { draft: splitLines(completeDraft(saved)), revision };
}

export const markActive = (id: string): Promise<void> => set(ACTIVE, id);

/** Laporan yang terakhir dibuka. */
export async function readActive(): Promise<({ id: string } & Stored) | undefined> {
  await adoptOldDraft();
  const id = await get<string>(ACTIVE);
  const stored = id && (await readReport(id));
  return id && stored ? { id, ...stored } : undefined;
}

/** Laporan ini sudah disimpan tab lain sesudah terakhir dibaca di sini. */
export class ChangedElsewhere extends Error {}

const store = createStore("keyval-store", "keyval");

/**
 * Simpan laporan dan kembalikan revisinya. Dengan `known`, penyimpanan ditolak kalau ada
 * yang lebih baru. Semuanya satu transaksi, jadi dua tab tidak bisa saling mendahului.
 */
export async function saveReport(
  id: string,
  draft: Draft,
  { kind, untouched, known }: { kind: string; untouched?: boolean; known?: number },
): Promise<number> {
  const title = draft.identity.title.replaceAll("*", "").trim();
  return store(
    "readwrite",
    (keyval) =>
      new Promise<number>((resolve, reject) => {
        const { transaction } = keyval;
        let revision = 0;
        const reading: IDBRequest<Shelved[] | undefined> = keyval.get(SHELF);
        reading.onsuccess = () => {
          const shelf = reading.result ?? [];
          const last = shelf.find((item) => item.id === id)?.updated ?? 0;
          if (known !== undefined && last > known) {
            reject(new ChangedElsewhere());
            return;
          }
          revision = Math.max(Date.now(), last + 1);
          keyval.put(draft, draftKey(id));
          keyval.put(
            [
              ...shelf.filter((item) => item.id !== id),
              { id, title, kind, updated: revision, untouched },
            ],
            SHELF,
          );
          keyval.put(id, ACTIVE);
        };
        transaction.oncomplete = () => resolve(revision);
        transaction.onabort = () => reject(transaction.error);
      }),
  );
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
