"use client";

import { BadgeCheck } from "lucide-react";
import { useState } from "react";
import {
  findTemplate,
  GALLERY,
  GROUPS,
  isOfficial,
  searchTemplates,
  type GalleryItem,
  type TemplateGroup,
} from "@/lib/gallery";
import { REPORT_TYPE_LABELS, templateFor, type Campus } from "@/lib/templates";
import { MiniPaper } from "./mini-paper";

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

function TemplatePaper({ item, campus }: { item: GalleryItem; campus: Campus }) {
  const { chapters, format } = {
    ...templateFor(campus, item.type, item.doc),
    ...(item.chapters && { chapters: item.chapters }),
    ...(item.format && { format: item.format }),
  };
  return (
    <MiniPaper
      name={nameOnCover(item)}
      chapters={chapters()}
      arabic={format?.chapter_style === "angka"}
      className="transition-shadow group-hover:shadow-[0_0_0_2px_var(--color-cover)]"
    />
  );
}

const CHIP =
  "min-h-11 shrink-0 border-b-2 border-transparent px-3 text-[0.95rem] font-medium whitespace-nowrap text-soft hover:text-ink aria-pressed:border-cover aria-pressed:font-semibold aria-pressed:text-ink";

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
        <fieldset className="flex rounded-lg bg-well p-1">
          <legend className="sr-only">Format kampus</legend>
          {(
            [
              ["telkom", "Telkom University"],
              ["umum", "Kampus lain"],
            ] as [Campus, string][]
          ).map(([value, label]) => (
            <label
              key={value}
              className="flex min-h-10 cursor-pointer items-center rounded-md px-4 text-[0.95rem] font-medium text-soft has-checked:bg-paper has-checked:font-semibold has-checked:text-ink has-checked:shadow-sheet has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cover"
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
          className="min-h-12 min-w-0 grow rounded-lg border border-edge bg-paper px-4 text-base placeholder:text-soft sm:max-w-xs"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {!query.trim() && (
        <div
          role="group"
          aria-label="Kelompok template"
          className="mt-4 flex overflow-x-auto border-b border-line [scrollbar-width:none]"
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

      <p className="mt-4 max-w-[75ch] text-sm text-soft">
        <strong className="font-semibold text-cover">Panduan FTE Telkom</strong> disusun dari dokumen
        resmi Fakultas Teknik Elektro. <strong className="font-semibold text-ink">Format umum</strong>{" "}
        mengikuti kebiasaan mahasiswa, jadi cocokkan dulu dengan arahan dosenmu.
      </p>

      {shown.length ? (
        <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {shown.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="group block w-full rounded-md text-left"
                onClick={() => onPick(item)}
              >
                <TemplatePaper item={item} campus={campus} />
                <span className="mt-3 block leading-snug font-semibold">{item.name}</span>
                <span className="mt-0.5 block text-sm leading-snug text-soft">{item.detail}</span>
                {isOfficial(item, campus) ? (
                  <span className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-cover">
                    <BadgeCheck aria-hidden className="size-4 shrink-0" />
                    Panduan FTE Telkom
                  </span>
                ) : (
                  <span className="mt-1.5 block text-xs leading-4 text-soft">Format umum</span>
                )}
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
