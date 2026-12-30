"use client";

import type { Active, Draft, Preview } from "@/lib/types";
import { SlideView, type Pick } from "./slide-view";

export function SlidePreview({
  draft,
  preview,
  active,
  onPick,
}: {
  draft: Draft;
  preview: Preview | null;
  active: Active;
  onPick: Pick;
}) {
  if (!preview) return <p className="py-6 text-soft">Menyusun slide…</p>;
  const labels = { assets: preview.assets, citations: preview.citations };
  return (
    <ol className="space-y-4">
      {preview.slides.map((slide, index) => (
        <li key={index}>
          <div className="sheet">
            <SlideView
              slide={slide}
              number={index + 1}
              draft={draft}
              labels={labels}
              theme={preview.theme}
              active={active}
              onPick={onPick}
            />
          </div>
          <details className="mt-1 text-sm">
            <summary className="py-1 text-soft">Catatan pembicara slide {index + 1}</summary>
            <p className="rounded-md bg-paper p-3 whitespace-pre-line">{slide.notes}</p>
          </details>
        </li>
      ))}
    </ol>
  );
}
