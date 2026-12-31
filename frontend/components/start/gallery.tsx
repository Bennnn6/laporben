"use client";

import { useState } from "react";
import {
  findTemplate,
  GALLERY,
  GROUPS,
  searchTemplates,
  type GalleryItem,
  type TemplateGroup,
} from "@/lib/gallery";
import { REPORT_TYPE_LABELS, templateFor, type Campus } from "@/lib/templates";
import { isAppendix, numberChapters } from "@/lib/headings";
import { roman } from "@/lib/text";

const POPULAR = [
  "tubes",
  "praktikum",
  "makalah",
  "kp",
  "proposal-kegiatan",
  "proposal-ta",
  "ta",
  "capstone-cd-1",
  "iot",
  "analisis-data",
].map((id) => findTemplate(id)!);

const nameOnCover = (item: GalleryItem) =>
  item.doc === "buku"
    ? "Buku Capstone Design"
    : item.doc
      ? `Dokumen ${item.doc}`
      : (item.label ?? REPORT_TYPE_LABELS[item.type]);

/** Lembar kecil berisi susunan babnya, supaya template terlihat bedanya sebelum dibuka. */
function MiniPaper({ item, campus }: { item: GalleryItem; campus: Campus }) {
  const { chapters, format } = {
    ...templateFor(campus, item.type, item.doc),
    ...(item.chapters && { chapters: item.chapters }),
    ...(item.format && { format: item.format }),
  };
  const titles = numberChapters(chapters());
  return (
    <span
      aria-hidden
      className="block aspect-[1/1.2] w-full overflow-hidden rounded-sm bg-paper px-[9%] pt-[11%] text-black shadow-sheet transition-transform group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
      style={{ fontFamily: "Tinos, serif" }}
    >
      <span className="block text-center text-[0.84rem] leading-tight font-bold wrap-break-word uppercase">
        {nameOnCover(item)}
      </span>
      <span className="mt-[11%] block space-y-1.5 text-[0.78rem] leading-tight">
        {titles.map(({ number, chapter }) => (
          <span key={number} className="flex gap-1.5">
            <span className="w-4 shrink-0">
              {isAppendix(number) || format?.chapter_style === "angka"
                ? number
                : roman(Number(number))}
            </span>
            <span className="min-w-0">
              {isAppendix(number) && "Lampiran: "}
              {chapter.title}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}

const CHIP =
  "min-h-11 shrink-0 rounded-full border border-transparent px-4 text-[0.95rem] font-medium whitespace-nowrap text-soft hover:text-ink aria-pressed:bg-ink aria-pressed:text-white";

/** Pilihan template dengan pencarian. Dipakai di halaman depan dan di editor. */
export function Gallery({
  campus,
  onCampus,
  onPick,
}: {
  campus: Campus;
  onCampus: (campus: Campus) => void;
  onPick: (item: GalleryItem) => void;
}) {
  const [group, setGroup] = useState<TemplateGroup | "Sering dipakai">("Sering dipakai");
  const [query, setQuery] = useState("");
  const shown = query.trim()
    ? searchTemplates(query)
    : group === "Sering dipakai"
      ? POPULAR
      : GALLERY.filter((item) => item.group === group);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <fieldset className="flex rounded-full bg-paper p-1 shadow-sheet">
          <legend className="sr-only">Format kampus</legend>
          {(
            [
              ["telkom", "Telkom University"],
              ["umum", "Kampus lain"],
            ] as [Campus, string][]
          ).map(([value, label]) => (
            <label
              key={value}
              className="flex min-h-10 cursor-pointer items-center rounded-full px-4 text-[0.95rem] font-medium text-soft has-checked:bg-cover has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cover"
            >
              <input
                type="radio"
                name="kampus"
                className="sr-only"
                checked={campus === value}
                onChange={() => onCampus(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <input
          type="search"
          aria-label="Cari template"
          placeholder={`Cari di ${GALLERY.length} template`}
          className="min-h-12 min-w-0 grow rounded-full bg-paper px-5 text-base shadow-sheet placeholder:text-soft sm:max-w-xs"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {!query.trim() && (
        <div
          role="group"
          aria-label="Kelompok template"
          className="mt-4 flex gap-1 overflow-x-auto [scrollbar-width:none]"
        >
          {(["Sering dipakai", ...GROUPS] as const).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={group === name}
              className={CHIP}
              onClick={() => setGroup(name)}
            >
              {name}
            </button>
          ))}
        </div>
      )}

      {shown.length ? (
        <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {shown.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="group block w-full rounded-md text-left"
                onClick={() => onPick(item)}
              >
                <MiniPaper item={item} campus={campus} />
                <span className="mt-3 block leading-snug font-semibold">{item.name}</span>
                <span className="mt-0.5 block text-sm leading-snug text-soft">{item.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-8">
          Tidak ada template untuk “{query.trim()}”. Coba kata lain, atau mulai dari{" "}
          <button
            type="button"
            className="min-h-11 font-semibold text-cover underline underline-offset-4"
            onClick={() => onPick(findTemplate("kosong")!)}
          >
            kertas kosong
          </button>
          .
        </p>
      )}
    </div>
  );
}
