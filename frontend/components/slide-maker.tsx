"use client";

import Link from "next/link";
import { useState } from "react";
import { hasContent } from "@/lib/draft";
import { locate } from "@/lib/paper";
import { richLength } from "@/lib/rich";
import { sentenceSpans } from "@/lib/text";
import type { Draft } from "@/lib/types";
import { usePreview } from "@/lib/use-draft";
import { EditorProvider } from "./form/context";
import { DesignForm } from "./form/design-form";
import { SlidePoints } from "./form/slide-points";
import { SlidePreview } from "./preview/slide-preview";
import { OfflineNotice, useWorkspace, ViewTabs } from "./workspace";

type View = "atur" | "slide";

/** Tempat kursor untuk kalimat yang dipilih di slide. */
function sentenceTarget(draft: Draft, blockId: string, sentence: number) {
  const block = locate(draft, blockId)?.block;
  if (block?.type === "list") return { key: `${blockId}:${sentence}`, at: 0 };
  if (block?.type !== "paragraph") return { key: blockId };
  const start = sentenceSpans(block.text)[sentence]?.start ?? 0;
  return { key: blockId, at: richLength(block.text.slice(0, start)) };
}

function ChapterPicker() {
  const { draft, update } = useWorkspace();
  return (
    <fieldset>
      <legend className="text-lg font-bold">Bab yang dipresentasikan</legend>
      <p className="mt-1 text-soft">
        Poinnya diambil dari kalimat laporan. Buka subbabnya kalau mau menulis poin sendiri.
      </p>
      <ul className="mt-4 divide-y divide-desk-deep border-y border-desk-deep">
        {draft.chapters.map((chapter, index) => chapter.role !== "appendix" && (
          <li key={chapter.id} className="py-3">
            <label className="flex w-fit cursor-pointer items-center gap-3 py-1 font-semibold">
              <input
                type="checkbox"
                className="size-4.5 accent-cover"
                checked={chapter.in_slides}
                onChange={(event) =>
                  update((next) => {
                    next.chapters[index].in_slides = event.target.checked;
                  })
                }
              />
              {chapter.title || `Bab ${index + 1}`}
            </label>
            {chapter.in_slides && (
              <div className="mt-2 space-y-1.5 pl-7.5">
                {chapter.sections.map((section) => (
                  <SlidePoints key={section.id} section={section} />
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

export function SlideMaker() {
  const { draft, update, updateWithUndo, go } = useWorkspace();
  const { preview, failed, retry } = usePreview(draft, true);
  const [view, setView] = useState<View>("atur");
  const empty = !hasContent(draft);

  return (
    <EditorProvider value={{ draft, preview, update, updateWithUndo }}>
      <div className="flex min-h-0 grow">
        <main
          className={`w-full min-w-0 space-y-10 overflow-y-auto bg-paper px-4 pt-7 pb-20 sm:px-8 lg:w-[42%] lg:max-w-[34rem] ${view === "atur" ? "" : "max-lg:hidden"}`}
        >
          <div>
            <h1 className="text-[1.7rem] leading-tight font-bold tracking-tight">Slide presentasi</h1>
            <p className="mt-2 text-soft">
              Dibuat dari isi laporanmu. Tidak wajib, laporan tetap bisa diunduh tanpa slide.
            </p>
          </div>
          <DesignForm />
          <ChapterPicker />
        </main>

        <aside
          aria-label="Pratinjau"
          className={`min-w-0 grow flex-col ${view === "atur" ? "hidden lg:flex" : "flex"}`}
        >
          <OfflineNotice failed={failed} retry={retry} />
          <div
            role="region"
            aria-label="Pratinjau slide"
            tabIndex={0}
            className="min-h-0 grow overflow-y-auto px-4 py-6 sm:px-8"
          >
            {empty ? (
              <div className="mx-auto max-w-md pt-[12vh]">
                <p className="text-xl font-bold">Slide diambil dari laporan</p>
                <p className="mt-2">
                  Laporanmu masih kosong, jadi belum ada yang bisa dipresentasikan.
                </p>
                <Link
                  href="/editor"
                  className="mt-5 inline-flex min-h-11 items-center rounded-md bg-cover px-4 font-semibold text-white hover:bg-cover-deep"
                >
                  Isi laporan dulu
                </Link>
              </div>
            ) : (
              <SlidePreview
                draft={draft}
                preview={preview}
                onPick={(blockId, sentence) => go(sentenceTarget(draft, blockId, sentence))}
              />
            )}
          </div>
        </aside>
      </div>
      <ViewTabs<View>
        views={[
          ["atur", "Atur"],
          ["slide", "Slide"],
        ]}
        view={view}
        onChange={setView}
      />
    </EditorProvider>
  );
}
