"use client";

import { BadgeCheck, Search } from "lucide-react";
import { useState } from "react";
import {
  findTemplate,
  GALLERY,
  GROUPS,
  isOfficial,
  nameOnCover,
  popularFor,
  searchTemplates,
  type GalleryItem,
  type TemplateGroup,
} from "@/lib/gallery";
import { templateFor, type Campus } from "@/lib/templates";
import { MiniPaper } from "./mini-paper";

const SPINES: Record<TemplateGroup, string> = {
  "Tugas kuliah": "var(--color-jilid-kuliah)",
  Proposal: "var(--color-jilid-proposal)",
  "Magang dan kegiatan": "var(--color-jilid-magang)",
  "Tugas akhir": "var(--color-jilid-akhir)",
  "Pendidikan dan kesehatan": "var(--color-jilid-ajar)",
  Teknis: "var(--color-jilid-teknis)",
};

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
      spine={SPINES[item.group]}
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
      ? popularFor(campus)
      : GALLERY.filter((item) => item.group === group);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <label className="relative min-w-0 grow basis-64 sm:max-w-md">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-soft"
          />
          <input
            type="search"
            aria-label="Cari template"
            placeholder={`Cari di ${GALLERY.length} template`}
            className="min-h-12 w-full rounded-lg border border-edge bg-paper pr-4 pl-11 text-base placeholder:text-soft hover:border-soft"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 text-[0.95rem] text-soft">
          Format
          <select
            aria-label="Format"
            className="min-h-12 rounded-lg border border-edge bg-paper px-3 font-semibold text-ink hover:border-soft"
            value={campus}
            onChange={(event) => onCampus(event.target.value as Campus)}
          >
            <option value="umum">Umum</option>
            <option value="telkom">Telkom University</option>
          </select>
        </label>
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
              {name !== "Sering dipakai" && (
                <span
                  aria-hidden
                  className="mr-2 inline-block h-3.5 w-1.5 rounded-xs align-[-0.1em]"
                  style={{ background: SPINES[name] }}
                />
              )}
              {name}
            </button>
          ))}
        </div>
      )}

      <p className="mt-4 max-w-[75ch] text-sm text-soft">
        Susunannya mengikuti kebiasaan mahasiswa dan bisa diubah, jadi cocokkan dengan arahan dosenmu.
        {shown.some((item) => isOfficial(item, campus)) && (
          <>
            {" "}
            Yang bertanda <strong className="font-semibold text-cover">Panduan FTE Telkom</strong>{" "}
            disusun dari dokumen resmi Fakultas Teknik Elektro.
          </>
        )}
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
                {isOfficial(item, campus) && (
                  <span className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-cover">
                    <BadgeCheck aria-hidden className="size-4 shrink-0" />
                    Panduan FTE Telkom
                  </span>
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
