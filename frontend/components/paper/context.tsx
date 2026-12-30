"use client";

import { createContext, useContext } from "react";
import type { Focus } from "@/lib/paper";
import type { Draft, Preview } from "@/lib/types";
import type { Labels } from "@/lib/text";

export type PaperActions = {
  /** Simpan teks. `at` diisi kalau kursornya harus dipindahkan juga. */
  write: (key: string, value: string, at?: number, end?: number) => void;
  /** Ubah draf, lalu pindahkan kursor ke tempat yang dikembalikan. */
  run: (recipe: (draft: Draft) => Focus | void, separate?: boolean) => void;
  focus: (key: string, at?: number) => void;
  /** Pindah ke teks sebelum atau sesudahnya di kertas. */
  step: (from: HTMLElement, offset: -1 | 1, at: "start" | "end") => boolean;
  /** Gambar yang ditempel atau dijatuhkan masuk di dekat teks ini. */
  addImage: (key: string, file: File) => void;
};

type PaperValue = {
  actions: PaperActions;
  labels: Labels;
  equations: Preview["equations"];
};

export const PaperContext = createContext<PaperValue | null>(null);

export function usePaper(): PaperValue {
  const value = useContext(PaperContext);
  if (!value) throw new Error("usePaper harus dipakai di dalam kertas");
  return value;
}
