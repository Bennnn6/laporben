"use client";

import { TextArea } from "@/components/ui/controls";
import type { Section } from "@/lib/types";
import { findSection, useEditor } from "./context";

export function SlidePoints({ section }: { section: Section }) {
  const { preview, update } = useEditor();
  const manual = section.slide_points !== null;
  const blockIds = new Set(section.blocks.map((block) => block.id));
  const automatic = (preview?.slides ?? [])
    .flatMap((slide) => slide.columns.flatMap((column) => column.points))
    .filter((point) => point.block_id && blockIds.has(point.block_id))
    .map((point) => point.text);

  const set = (points: string[] | null) =>
    update((draft) => {
      const target = findSection(draft, section.id);
      if (target) target.slide_points = points;
    });

  return (
    <details className="rounded-md border border-line px-3 py-1" open={manual || undefined}>
      <summary className="py-2 text-sm font-semibold">
        {section.title || "Subbab"}
        <span className="font-normal text-soft">
          {manual ? ", poin tulis sendiri" : `, ${automatic.length} poin otomatis`}
        </span>
      </summary>
      <div className="pb-3">
        {manual ? (
          <>
            <TextArea
              aria-label={`Poin slide untuk ${section.title}`}
              className="min-h-24"
              value={section.slide_points?.join("\n") ?? ""}
              placeholder="Satu poin per baris"
              onChange={(event) => set(event.target.value.split("\n").slice(0, 30))}
            />
            <button
              type="button"
              className="mt-1 min-h-9 text-sm font-semibold underline underline-offset-4"
              onClick={() => set(null)}
            >
              Kembali ke poin otomatis
            </button>
          </>
        ) : (
          <>
            {automatic.length > 0 ? (
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {automatic.map((text, index) => (
                  <li key={index}>{text}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-soft">Belum ada poin. Teks yang sudah ditulis masuk ke catatan pembicara.</p>
            )}
            <button
              type="button"
              className="mt-2 min-h-9 text-sm font-semibold underline underline-offset-4"
              onClick={() => set(automatic.length ? automatic : [""])}
            >
              Ubah poinnya
            </button>
          </>
        )}
      </div>
    </details>
  );
}
