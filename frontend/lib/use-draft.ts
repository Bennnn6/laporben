"use client";

import { get, set, update as updateStored } from "idb-keyval";
import { produce } from "immer";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchDesigns, fetchPreview } from "./api";
import { completeDraft, emptyDraft, hasContent } from "./draft";
import { applyTemplate, type Campus } from "./templates";
import type { DesignSample, Draft, Preview } from "./types";

const STORAGE_KEY = "laporben-draf";
const ASSETS_KEY = "laporben-kampus";

export const REMEMBERED = [
  "author",
  "student_id",
  "class_name",
  "study_program",
  "faculty",
  "university",
  "city",
  "logo",
  "footer_image",
] as const satisfies (keyof Draft["identity"])[];
type Profile = Partial<Pick<Draft["identity"], (typeof REMEMBERED)[number]>> & { campus?: Campus };

/** Identitas dan logo cukup diisi sekali, lalu dipakai lagi di laporan berikutnya. */
export async function rememberProfile(profile: Profile): Promise<void> {
  try {
    await updateStored<Profile>(ASSETS_KEY, (saved) => ({ ...saved, ...profile }));
  } catch {
    // Tanpa penyimpanan, pengguna hanya perlu mengunggahnya lagi nanti.
  }
}

async function newDraft(): Promise<Draft> {
  const draft = emptyDraft();
  try {
    const { campus, ...identity } = (await get<Profile>(ASSETS_KEY)) ?? {};
    Object.assign(draft.identity, identity);
    if (campus) applyTemplate(draft, campus, draft.identity.doc_type);
  } catch {
    // Sama seperti di atas.
  }
  return draft;
}

export type Update = (recipe: (draft: Draft) => void) => void;
export type Notice = { message: string; undo?: () => void };

async function readSaved(): Promise<Draft | undefined> {
  try {
    const saved = await get<Partial<Draft>>(STORAGE_KEY);
    return saved && completeDraft(saved);
  } catch {
    return undefined;
  }
}

export const SAMPLES = {
  praktikum: { file: "/contoh.json", label: "Laporan praktikum" },
  capstone: { file: "/contoh-capstone.json", label: "Capstone CD-3 Telkom" },
  tubes: { file: "/contoh-tubes.json", label: "Tugas besar kelompok Telkom" },
  kp: { file: "/contoh-kp.json", label: "Kerja praktik Telkom" },
} as const;
export type SampleName = keyof typeof SAMPLES;

async function readSample(name: SampleName): Promise<Draft> {
  const response = await fetch(SAMPLES[name].file);
  if (!response.ok) throw new Error("Contoh data gagal dimuat");
  return completeDraft(await response.json());
}

/** Draf yang masih kosong tidak perlu ditawarkan untuk dikembalikan. */
const worthKeeping = (draft: Draft | null) => (draft && hasContent(draft) ? draft : null);

export function useDraft() {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saved, setSaved] = useState(true);

  const replace = useCallback((next: Draft, previous: Draft | null, message: string) => {
    setDraft(next);
    setNotice({
      message,
      undo: previous
        ? () => {
            setDraft(previous);
            setNotice(null);
          }
        : undefined,
    });
  }, []);

  const loadSample = useCallback(
    async (previous: Draft | null, name: SampleName) => {
      try {
        const sample = await readSample(name);
        replace(
          sample,
          worthKeeping(previous),
          "Contoh data dimuat. Nama dan angkanya hanya ilustrasi.",
        );
      } catch {
        setDraft((current) => current ?? emptyDraft());
        setNotice({ message: "Contoh data gagal dimuat. Periksa koneksi, lalu coba lagi." });
      }
    },
    [replace],
  );

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      const existing = await readSaved();
      const query = new URLSearchParams(window.location.search);
      const wanted = query.get("contoh");
      if (wanted) {
        window.history.replaceState(null, "", window.location.pathname);
        await loadSample(
          existing ?? null,
          wanted in SAMPLES ? (wanted as SampleName) : "praktikum",
        );
      } else {
        setDraft(existing ?? (await newDraft()));
      }
    })();
  }, [loadSample]);

  useEffect(() => {
    if (!draft) return;
    const timer = setTimeout(async () => {
      try {
        await set(STORAGE_KEY, draft);
        setSaved(true);
      } catch {
        setSaved(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 12_000);
    return () => clearTimeout(timer);
  }, [notice]);

  const update = useCallback<Update>((recipe) => {
    setDraft((current) =>
      current
        ? produce(current, (next) => {
            recipe(next);
          })
        : current,
    );
  }, []);

  /** Untuk penghapusan: jalankan, lalu tawarkan pembatalan. */
  const updateWithUndo = useCallback(
    (message: string, recipe: (draft: Draft) => void) => {
      if (!draft) return;
      const next = produce(draft, (copy) => {
        recipe(copy);
      });
      replace(next, draft, message);
    },
    [draft, replace],
  );

  return {
    draft,
    saved,
    notice,
    dismissNotice: () => setNotice(null),
    update,
    updateWithUndo,
    fillSample: (name: SampleName) => loadSample(draft, name),
    /** Ganti draf dengan yang baru dibuka. Draf lama bisa dikembalikan. */
    openDraft: (next: Draft, message: string) => replace(next, worthKeeping(draft), message),
    reset: async () => replace(await newDraft(), worthKeeping(draft), "Draf dikosongkan."),
  };
}

/** Slide hanya disusun di halaman slide, jadi laporan tidak menunggunya. */
export function usePreview(draft: Draft, withSlides: boolean) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        setPreview(await fetchPreview(draft, withSlides, controller.signal));
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draft, withSlides, attempt]);

  return { preview, failed, retry: () => setAttempt((count) => count + 1) };
}

/** Contoh slide pengguna dalam semua desain. Hanya diminta di halaman slide. */
export function useDesigns(draft: Draft): DesignSample[] {
  const [samples, setSamples] = useState<DesignSample[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        setSamples(await fetchDesigns(draft, controller.signal));
      } catch {
        // Pemberitahuan server mati sudah ditampilkan oleh pratinjau.
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draft]);

  return samples;
}
