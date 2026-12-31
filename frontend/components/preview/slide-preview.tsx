"use client";

import { Tag } from "@/components/ui/controls";
import type { Draft, Preview } from "@/lib/types";
import { SlideView, type Pick } from "./slide-view";

export function SlidePreview({
  draft,
  preview,
  onPick,
}: {
  draft: Draft;
  preview: Preview | null;
  onPick: Pick;
}) {
  if (!preview) return <p className="py-6 text-soft">Menyusun slide…</p>;
  return (
    <>
      <p className="mx-auto mb-4 flex max-w-[74rem] items-center gap-2">
        <Tag>{preview.slides.length} slide</Tag>
        <Tag>{preview.theme.name}</Tag>
        <span className="text-sm text-soft">Klik kalimat di slide untuk mengubahnya di laporan.</span>
      </p>
      <ol className="mx-auto grid max-w-[74rem] gap-x-6 gap-y-5 2xl:grid-cols-2">
      {preview.slides.map((slide, index) => (
        <li key={index}>
          <div className="sheet">
            <SlideView
              slide={slide}
              number={index + 1}
              draft={draft}
              theme={preview.theme}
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
    </>
  );
}
