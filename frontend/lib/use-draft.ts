"use client";

import { get, set } from "idb-keyval";
import { produce } from "immer";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchPreview } from "./api";
import { emptyDraft, hasContent } from "./draft";
import type { Draft, Preview } from "./types";

const STORAGE_KEY = "laporben-draf";

export type Update = (recipe: (draft: Draft) => void) => void;
export type Notice = { message: string; undo?: () => void };

async function readSaved(): Promise<Draft | undefined> {
  try {
    return await get<Draft>(STORAGE_KEY);
  } catch {
    return undefined;
  }
}

async function readSample(): Promise<Draft> {
  const response = await fetch("/contoh.json");
  if (!response.ok) throw new Error("Contoh data gagal dimuat");
  return response.json();
}

export function useDraft() {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saved, setSaved] = useState(true);

  const replace = useCallback((next: Draft, previous: Draft | null, message: string) => {
    setDraft(next);
    setNotice({
      message,
      undo:
        previous && hasContent(previous)
          ? () => {
              setDraft(previous);
              setNotice(null);
            }
          : undefined,
    });
  }, []);

  const loadSample = useCallback(
    async (previous: Draft | null) => {
      try {
        const sample = await readSample();
        replace(sample, previous, "Contoh data dimuat. Angka pengukurannya hanya ilustrasi.");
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
      if (new URLSearchParams(window.location.search).has("contoh")) {
        window.history.replaceState(null, "", window.location.pathname);
        await loadSample(existing ?? null);
      } else {
        setDraft(existing ?? emptyDraft());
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
    fillSample: () => loadSample(draft),
    reset: () => replace(emptyDraft(), draft, "Draf dikosongkan."),
  };
}

export function usePreview(draft: Draft | null) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!draft) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        setPreview(await fetchPreview(draft, controller.signal));
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draft, attempt]);

  return { preview, failed, retry: () => setAttempt((count) => count + 1) };
}
