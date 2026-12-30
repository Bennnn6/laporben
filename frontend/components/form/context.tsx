"use client";

import { createContext, useContext } from "react";
import type { Update } from "@/lib/use-draft";
import type { Draft, Preview, Section } from "@/lib/types";

type EditorContextValue = {
  draft: Draft;
  preview: Preview | null;
  update: Update;
  updateWithUndo: (message: string, recipe: (draft: Draft) => void) => void;
};

const EditorContext = createContext<EditorContextValue | null>(null);

export const EditorProvider = EditorContext.Provider;

export function useEditor(): EditorContextValue {
  const value = useContext(EditorContext);
  if (!value) throw new Error("useEditor harus dipakai di dalam EditorProvider");
  return value;
}

export function findSection(draft: Draft, id: string): Section | undefined {
  return draft.chapters.flatMap((chapter) => chapter.sections).find((s) => s.id === id);
}
