"use client";

import { Button, Field, TextInput } from "@/components/ui/controls";
import { isFilled, newBlock, newChapter, newSection } from "@/lib/draft";
import { chapterHeading, sectionNumbers } from "@/lib/headings";
import type { BlockType, Chapter, Section } from "@/lib/types";
import { BlockEditor } from "./block-editor";
import { findSection, move, useEditor } from "./context";
import { SlidePoints } from "./slide-points";

const ADD_BLOCK: [BlockType, string][] = [
  ["paragraph", "Paragraf"],
  ["list", "Daftar"],
  ["figure", "Gambar"],
  ["table", "Tabel"],
];

function SectionEditor({
  section,
  chapter,
  number,
}: {
  section: Section;
  chapter: Chapter;
  number: string;
}) {
  const { draft, update, updateWithUndo } = useEditor();
  const isFirst = chapter.sections[0]?.id === section.id;

  function remove() {
    const drop = (draft: { chapters: Chapter[] }) => {
      const parent = draft.chapters.find((c) => c.id === chapter.id);
      if (parent) parent.sections = parent.sections.filter((s) => s.id !== section.id);
    };
    if (section.blocks.some(isFilled)) updateWithUndo(`${section.title || "Subbab"} dihapus.`, drop);
    else update(drop);
  }

  return (
    <section
      id={section.id}
      aria-label={section.title || "Subbab tanpa judul"}
      className="space-y-5 border-t border-desk-deep pt-6"
    >
      <div className="flex items-end gap-2">
        <Field label={`${section.level === 3 && !isFirst ? "Sub-subbab" : "Subbab"} ${number}`} className="grow">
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
      {section.blocks.map((block, index) => (
        <BlockEditor
          key={block.id}
          block={block}
          sectionId={section.id}
          index={index}
          count={section.blocks.length}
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
      {draft.slides.enabled && chapter.in_slides && <SlidePoints section={section} />}
    </section>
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
      <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih bab">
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
        <Button kind="quiet" disabled={draft.chapters.length >= 12} onClick={addChapter}>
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          {draft.slides.enabled && (
            <label className="flex cursor-pointer items-center gap-2 py-1 text-sm">
              <input
                type="checkbox"
                className="accent-cover"
                checked={chapter.in_slides}
                onChange={(event) =>
                  edit((target) => {
                    target.in_slides = event.target.checked;
                  })
                }
              />
              Tampilkan bab ini di slide
            </label>
          )}
          <span className="flex flex-wrap">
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

      {chapter.sections.map((section) => (
        <SectionEditor
          key={section.id}
          section={section}
          chapter={chapter}
          number={numbers[section.id]?.number ?? ""}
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
