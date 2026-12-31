"use client";

import { newChapter } from "@/lib/draft";
import { chapterHeading, numberChapters, sectionNumbers } from "@/lib/headings";
import { coverKey } from "@/lib/checks";
import { isFilled } from "@/lib/draft";
import type { Draft } from "@/lib/types";
import type { PaperHandle } from "./paper/paper";
import { Button } from "./ui/controls";

const ROW =
  "flex w-full gap-2.5 rounded-lg px-3 py-2 text-left leading-snug text-soft hover:text-ink aria-[current]:bg-paper aria-[current]:font-semibold aria-[current]:text-ink max-xl:min-h-11 max-xl:items-center max-xl:aria-[current]:bg-tint";

/** Daftar isi di samping kertas. Bab yang sedang dilihat menampilkan subbabnya. */
export function Outline({
  draft,
  current,
  paper,
  onShow,
}: {
  draft: Draft;
  /** Halaman yang sedang terlihat. */
  current: string;
  paper: React.RefObject<PaperHandle | null>;
  onShow: (outline: string) => void;
}) {
  return (
    <nav aria-label="Isi laporan" className="text-[0.95rem]">
      <ul className="space-y-0.5">
        <li>
          <button
            type="button"
            className={ROW}
            aria-current={current === "sampul" || undefined}
            onClick={() => {
              onShow("sampul");
              if (!draft.identity.title.trim()) paper.current?.focus(coverKey("title"));
            }}
          >
            Sampul
          </button>
        </li>
        {numberChapters(draft.chapters).map(({ number, chapter }) => {
          const open = current === chapter.id;
          const [label] = chapterHeading(draft.format, number, "");
          const numbers = sectionNumbers(chapter, number);
          return (
            <li key={chapter.id}>
              <button
                type="button"
                className={ROW}
                aria-current={open || undefined}
                onClick={() => onShow(chapter.id)}
              >
                <span className="w-6 shrink-0">{label.replace(/^(BAB|LAMPIRAN) |\.$/gi, "")}</span>
                <span className="min-w-0 wrap-break-word">{chapter.title || "Tanpa judul"}</span>
              </button>
              {open && (
                <ul className="mb-1.5">
                  {chapter.sections
                    .filter((section) => section.title.trim())
                    .map((section) => (
                      <li key={section.id}>
                        <button
                          type="button"
                          className={`flex w-full gap-2 rounded-lg py-1.5 pr-3 text-left text-sm leading-snug hover:text-cover max-xl:min-h-11 max-xl:items-center ${numbers[section.id]?.level === 3 ? "pl-16" : "pl-11"} ${section.blocks.some(isFilled) ? "text-ink" : "text-soft"}`}
                          onClick={() => paper.current?.focus(section.id)}
                        >
                          <span className="shrink-0">{numbers[section.id]?.number}</span>
                          <span className="min-w-0 wrap-break-word">{section.title}</span>
                        </button>
                      </li>
                    ))}
                </ul>
              )}
            </li>
          );
        })}
        {draft.references.length > 0 && (
          <li>
            <button
              type="button"
              className={ROW}
              aria-current={current === "pustaka" || undefined}
              onClick={() => onShow("pustaka")}
            >
              Daftar pustaka
            </button>
          </li>
        )}
      </ul>
      <Button
        kind="quiet"
        className="mt-2"
        disabled={draft.chapters.length >= 20}
        onClick={() =>
          paper.current?.run((next) => {
            const added = newChapter("");
            const end = next.chapters.findIndex((chapter) => chapter.role === "appendix");
            next.chapters.splice(end < 0 ? next.chapters.length : end, 0, added);
            return { key: `bab:${added.id}`, at: 0 };
          }, true)
        }
      >
        Tambah bab
      </Button>
      <Button
        kind="quiet"
        disabled={draft.chapters.length >= 20}
        onClick={() =>
          paper.current?.run((next) => {
            const added = newChapter("", "appendix");
            next.chapters.push(added);
            return { key: `bab:${added.id}`, at: 0 };
          }, true)
        }
      >
        Tambah lampiran
      </Button>
    </nav>
  );
}
