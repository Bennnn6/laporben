"use client";

import { createContext, useContext } from "react";
import type { Update } from "@/lib/use-draft";
import type { Active, Block, Draft, Preview, Section } from "@/lib/types";

type EditorContextValue = {
  draft: Draft;
  preview: Preview | null;
  active: Active;
  setActive: (active: Active) => void;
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

export function findBlock(draft: Draft, id: string): Block | undefined {
  return draft.chapters
    .flatMap((chapter) => chapter.sections.flatMap((section) => section.blocks))
    .find((block) => block.id === id);
}

export function move<Item>(items: Item[], index: number, offset: number): void {
  const target = index + offset;
  if (target < 0 || target >= items.length) return;
  const [item] = items.splice(index, 1);
  items.splice(target, 0, item);
}
