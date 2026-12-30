"use client";

import { Button, Field, TextInput } from "@/components/ui/controls";
import { hasWriting, isFilled, newBlock, newChapter, newSection } from "@/lib/draft";
import { guideFor } from "@/lib/guide";
import { MAX_CHAPTERS, summarizeBlocks } from "@/lib/import";
import { chapterHeading, sectionNumbers } from "@/lib/headings";
import { useState } from "react";
import type { BlockType, Chapter, Section } from "@/lib/types";
import { BlockEditor } from "./block-editor";
import { ImportButton } from "./import-dialog";
import { findSection, move, useEditor } from "./context";

const ADD_BLOCK: [BlockType, string][] = [
  ["paragraph", "Paragraf"],
  ["list", "Daftar"],
  ["figure", "Gambar"],
  ["table", "Tabel"],
  ["equation", "Rumus"],
];

function SectionEditor({
  section,
  chapter,
  number,
  startOpen,
}: {
  section: Section;
  chapter: Chapter;
  number: string;
  startOpen: boolean;
}) {
  const { update, updateWithUndo } = useEditor();
  const guide = guideFor(section, chapter);
  // Hanya keadaan awal, supaya subbab tidak terlipat sendiri saat isinya bertambah.
  const [open] = useState(startOpen);
  const isFirst = chapter.sections[0]?.id === section.id;

  function remove() {
    const drop = (draft: { chapters: Chapter[] }) => {
      const parent = draft.chapters.find((c) => c.id === chapter.id);
      if (parent) parent.sections = parent.sections.filter((s) => s.id !== section.id);
    };
    if (section.blocks.some(isFilled))
      updateWithUndo(`${section.title || "Subbab"} dihapus.`, drop);
    else update(drop);
  }

  return (
    <details open={open} className="group border-t border-desk-deep">
      <summary className="flex min-h-13 list-none items-center gap-3 py-2 hover:text-cover [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="text-soft transition-transform group-open:rotate-90">
          ›
        </span>
        <span className="min-w-0 grow text-lg leading-snug font-semibold">
          {number} {section.title || "Subbab tanpa judul"}
        </span>
        <span className="shrink-0 text-sm text-soft">{summarizeBlocks(section.blocks)}</span>
      </summary>
      <div id={section.id} className="space-y-5 pt-2 pb-7">
        <div className="flex items-end gap-2">
          <Field
            label={`${section.level === 3 && !isFirst ? "Sub-subbab" : "Subbab"} ${number}`}
            className="grow"
          >
            <TextInput
              className="font-semibold"
              value={section.title}
              placeholder="Judul subbab"
              onChange={(event) =>
                update((draft) => {
                  const target = findSection(draft, section.id);
                  if (target) target.title = event.target.value;
                })
              }
            />
          </Field>
          <Button kind="danger" onClick={remove}>
            Hapus subbab
          </Button>
        </div>
        {!isFirst && (
          <label className="-mt-2 flex w-fit cursor-pointer items-center gap-2 py-1 text-sm">
            <input
              type="checkbox"
              className="accent-cover"
              checked={section.level === 3}
              onChange={(event) =>
                update((draft) => {
                  const target = findSection(draft, section.id);
                  if (target) target.level = event.target.checked ? 3 : 2;
                })
              }
            />
            Jadikan bagian dari subbab di atasnya
          </label>
        )}
        {!section.blocks.some(isFilled) && (
          <p className="rounded-md bg-marker/25 px-3.5 py-2.5 text-sm leading-relaxed">
            {guide.ask}
          </p>
        )}
        {section.blocks.map((block, index) => (
          <BlockEditor
            key={block.id}
            block={block}
            sectionId={section.id}
            index={index}
            count={section.blocks.length}
            example={index === 0 ? guide.example : undefined}
          />
        ))}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-soft">Tambah:</span>
          {ADD_BLOCK.map(([type, label]) => (
            <Button
              key={type}
              onClick={() =>
                update((draft) => {
                  findSection(draft, section.id)?.blocks.push(newBlock(type));
                })
              }
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
    </details>
  );
}

export function ChaptersForm({
  selected,
  onSelect,
}: {
  selected: string;
  onSelect: (id: string) => void;
}) {
  const { draft, update, updateWithUndo } = useEditor();
  const index = Math.max(
    0,
    draft.chapters.findIndex((chapter) => chapter.id === selected),
  );
  const chapter = draft.chapters[index];
  const numbers = sectionNumbers(chapter, index + 1);
  // Bab yang panjang tampil sebagai daftar subbab dulu, supaya mudah dicari.
  const short = chapter.sections.flatMap((section) => section.blocks).length <= 12;
  const label = (position: number) => {
    const [shown] = chapterHeading(draft.format, position + 1, "");
    return draft.format.chapter_style === "angka" ? `Bagian ${shown}` : shown.replace("BAB", "Bab");
  };

  const edit = (recipe: (target: Chapter) => void) =>
    update((next) => {
      const target = next.chapters.find((c) => c.id === chapter.id);
      if (target) recipe(target);
    });

  function addChapter() {
    const added = newChapter("Bab Baru");
    update((next) => {
      next.chapters.splice(index + 1, 0, added);
    });
    onSelect(added.id);
  }

  return (
    <div className="space-y-6">
      {!hasWriting(draft) && (
        <div className="rounded-lg bg-tint px-4 py-4 sm:px-5">
          <p className="font-semibold">Sudah punya teksnya?</p>
          <p className="mt-1 mb-3 text-sm text-soft">
            Tidak perlu menyalin satu per satu. Tempel seluruhnya, nanti dibagi ke bab yang sesuai.
          </p>
          <ImportButton kind="primary" onDone={onSelect} />
        </div>
      )}
      <div className="flex flex-wrap gap-2 xl:hidden" role="group" aria-label="Pilih bab">
        {draft.chapters.map((item, position) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === chapter.id}
            className="min-h-10 rounded-md border border-desk-deep bg-paper px-3 text-sm font-semibold hover:border-soft aria-pressed:border-cover aria-pressed:bg-cover aria-pressed:text-white"
            onClick={() => onSelect(item.id)}
          >
            {label(position)}
          </button>
        ))}
        <Button kind="quiet" disabled={draft.chapters.length >= MAX_CHAPTERS} onClick={addChapter}>
          Tambah bab
        </Button>
      </div>

      <div className="space-y-3">
        <Field label={`Judul ${label(index)}`}>
          <TextInput
            id={chapter.id}
            className="text-lg font-semibold"
            value={chapter.title}
            onChange={(event) =>
              edit((target) => {
                target.title = event.target.value;
              })
            }
          />
        </Field>
        <div>
          <span className="-ml-3.5 flex flex-wrap">
            {hasWriting(draft) && (
              <ImportButton kind="quiet" label="Tempel semua isi" onDone={onSelect} />
            )}
            <Button
              kind="quiet"
              disabled={index === 0}
              onClick={() => update((next) => move(next.chapters, index, -1))}
            >
              Pindah ke depan
            </Button>
            <Button
              kind="quiet"
              disabled={index === draft.chapters.length - 1}
              onClick={() => update((next) => move(next.chapters, index, 1))}
            >
              Pindah ke belakang
            </Button>
            <Button
              kind="danger"
              disabled={draft.chapters.length === 1}
              onClick={() =>
                updateWithUndo(`${label(index)} dihapus.`, (next) => {
                  next.chapters.splice(index, 1);
                })
              }
            >
              Hapus bab
            </Button>
          </span>
        </div>
      </div>

      {chapter.sections.map((section, position) => (
        <SectionEditor
          key={section.id}
          section={section}
          chapter={chapter}
          number={numbers[section.id]?.number ?? ""}
          startOpen={short || position === 0}
        />
      ))}
      <Button
        className="w-full border-dashed"
        onClick={() => edit((target) => target.sections.push(newSection("")))}
      >
        Tambah subbab
      </Button>
    </div>
  );
}
