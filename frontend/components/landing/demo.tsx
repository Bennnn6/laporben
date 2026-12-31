"use client";

import { ArrowRight } from "lucide-react";
import { Button, Tag } from "@/components/ui/controls";
import { pointsOf } from "@/lib/steps";
import type { Points } from "@/lib/pending";
import { findTemplate } from "@/lib/gallery";
import { templateFor } from "@/lib/templates";

const pt = (size: number) => `calc(var(--pt) * ${size})`;
const cm = (size: number) => `calc(var(--cm) * ${size})`;

export const SAMPLE: Points = {
  title: "Pengaruh Jam Tidur terhadap Konsentrasi Belajar",
  text: [
    "- Banyak mahasiswa tidur kurang dari enam jam saat minggu ujian.",
    "- Kurang tidur membuat fokus di kelas pagi menurun.",
    "- Laporan ini membandingkan jam tidur dan nilai kuis.",
  ].join("\n"),
};

export type DemoType = "tubes" | "makalah" | "praktikum" | "proposal-kegiatan" | "ta";

/** Nama di tombol, dan tulisan di sampulnya. */
const TYPES: [id: DemoType, name: string, cover: string][] = [
  ["tubes", "Tugas besar", "LAPORAN TUGAS BESAR"],
  ["makalah", "Makalah", "MAKALAH"],
  ["praktikum", "Praktikum", "LAPORAN PRAKTIKUM"],
  ["proposal-kegiatan", "Proposal", "PROPOSAL KEGIATAN"],
  ["ta", "Skripsi", "TUGAS AKHIR"],
];

/** Bab pertama dari template yang sebenarnya. */
function openingOf(id: DemoType) {
  const item = findTemplate(id)!;
  const [chapter] = (item.chapters ?? templateFor("umum", item.type).chapters)();
  const [first, second] = chapter.sections.map(({ title }) => title);
  return { chapter: chapter.title, first: first || chapter.title, second };
}
type Opening = ReturnType<typeof openingOf>;

function CoverPage({ name, title }: { name: string; title: string }) {
  return (
    <div className="sheet">
      <div
        className="sheet-page flex flex-col items-center text-center font-bold"
        style={{
          fontFamily: "Tinos, serif",
          fontSize: pt(19),
          lineHeight: 1.35,
          padding: `${cm(2.4)} ${cm(1.8)} ${cm(2.4)}`,
        }}
      >
        <p>{name}</p>
        <p className="w-full uppercase wrap-anywhere" style={{ marginTop: cm(1.2), fontSize: pt(27), lineHeight: 1.2 }}>
          {title}
        </p>
        <span
          className="grid place-items-center rounded-full border border-dashed border-edge font-normal text-soft"
          style={{ width: cm(4.6), height: cm(4.6), marginTop: cm(1.6), fontSize: pt(15) }}
        >
          Logo kampus
        </span>
        <p style={{ marginTop: cm(2.4) }}>Mahasiswa Satu</p>
        <p className="font-normal">0000000001</p>
        <p className="mt-auto">PROGRAM STUDI</p>
        <p>UNIVERSITAS</p>
      </div>
    </div>
  );
}

function ContentPage({ opening, points }: { opening: Opening; points: string[] }) {
  return (
    <div className="sheet">
      <div
        className="sheet-page"
        style={{
          fontFamily: "Tinos, serif",
          fontSize: pt(19),
          lineHeight: 1.6,
          padding: `${cm(2.2)} ${cm(2.2)} ${cm(3)} ${cm(2.9)}`,
        }}
      >
        <p className="text-center font-bold" style={{ fontSize: pt(21), lineHeight: 1.3 }}>
          BAB I
          <br />
          {opening.chapter.toUpperCase()}
        </p>
        <p className="font-bold" style={{ marginTop: cm(0.8) }}>
          1.1&ensp;{opening.first}
        </p>
        {points.map((point, index) => (
          <p key={index} className="text-justify wrap-anywhere" style={{ textIndent: cm(1) }}>
            {point}
          </p>
        ))}
        {opening.second && (
          <p className="font-bold text-soft" style={{ marginTop: cm(0.6) }}>
            1.2&ensp;{opening.second}
          </p>
        )}
        <span className="absolute inset-x-0 text-center" style={{ bottom: cm(1.4), paddingLeft: cm(1) }}>
          1
        </span>
      </div>
    </div>
  );
}

function SlidePage({ opening, points }: { opening: Opening; points: string[] }) {
  return (
    <div className="sheet">
      <div
        className="slide-page flex flex-col bg-white text-black"
        style={{ fontFamily: "Carlito, sans-serif", padding: "6% 6.5% 4%" }}
      >
        <p className="font-bold" style={{ fontSize: pt(46), lineHeight: 1.1, color: "#1f458f" }}>
          {opening.first}
        </p>
        <ul className="space-y-[2.5%]" style={{ marginTop: "5%", fontSize: pt(33), lineHeight: 1.2 }}>
          {points.slice(0, 4).map((point, index) => (
            <li key={index} className="flex gap-[2%] wrap-anywhere">
              <span aria-hidden style={{ color: "#1f458f" }}>
                •
              </span>
              <span className="line-clamp-2">{point.replace(/\.$/, "")}</span>
            </li>
          ))}
        </ul>
        <span className="mt-auto self-end" style={{ fontSize: pt(20), color: "#1f458f" }}>
          2
        </span>
      </div>
    </div>
  );
}

const FIELD =
  "w-full rounded-lg border border-edge bg-paper px-3.5 py-2.5 text-base hover:border-soft";

/** Ketik di kiri, hasilnya langsung terlihat di kanan. Isinya ikut terbawa ke editor. */
export function Demo({
  type,
  onType,
  value,
  onChange,
  onStart,
}: {
  type: DemoType;
  onType: (type: DemoType) => void;
  value: Points;
  onChange: (value: Points) => void;
  onStart: () => void;
}) {
  const points = pointsOf(value.text);
  const title = value.title.trim() || "Judul laporan";
  const opening = openingOf(type);
  const cover = TYPES.find(([id]) => id === type)![2];
  return (
    <div className="grid overflow-hidden rounded-xl bg-paper shadow-pop lg:grid-cols-[5fr_7fr]">
      <div className="flex flex-col p-5 sm:p-7">
        <p className="text-lg font-bold">Coba ketik di sini</p>
        <fieldset className="mt-4">
          <legend className="mb-1.5 text-sm font-semibold">Jenis laporan</legend>
          <div className="flex flex-wrap gap-2">
            {TYPES.map(([id, name]) => (
              <label
                key={id}
                className="flex min-h-11 cursor-pointer items-center rounded-lg border border-edge px-3 text-[0.95rem] font-medium hover:border-soft has-checked:border-cover has-checked:bg-tint has-checked:font-semibold has-checked:text-cover-deep has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-cover"
              >
                <input
                  type="radio"
                  name="jenis"
                  className="sr-only"
                  checked={type === id}
                  onChange={() => onType(id)}
                />
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="mt-4 block">
          <span className="mb-1.5 block text-sm font-semibold">Judul</span>
          <input
            type="text"
            maxLength={150}
            className={FIELD}
            value={value.title}
            onChange={(event) => onChange({ ...value, title: event.target.value })}
          />
        </label>
        <label className="mt-4 flex grow flex-col">
          <span className="mb-1.5 block text-sm font-semibold">Poin, satu per baris</span>
          <textarea
            maxLength={1200}
            className={`${FIELD} min-h-40 grow resize-none leading-relaxed`}
            value={value.text}
            onChange={(event) => onChange({ ...value, text: event.target.value })}
          />
        </label>
        <Button className="mt-4 min-h-11 self-start" onClick={onStart}>
          Lanjutkan di editor
          <ArrowRight aria-hidden className="size-4" />
        </Button>
      </div>

      <div
        role="img"
        aria-label={`Pratinjau hasil: sampul dan Bab I berjudul ${title}, ditambah slide ${opening.first}`}
        className="relative overflow-hidden border-line bg-well p-5 max-lg:border-t sm:p-8 lg:border-l"
      >
        <div className="relative mx-auto aspect-[1/0.98] max-w-[38rem]">
          <div className="deal absolute top-0 left-0 w-[46%]">
            <CoverPage name={cover} title={title} />
          </div>
          <div className="deal absolute top-[4%] right-0 w-[55.5%] [animation-delay:110ms]">
            <ContentPage opening={opening} points={points} />
          </div>
          <div className="deal absolute bottom-0 left-0 w-[66%] shadow-pop [animation-delay:220ms]">
            <SlidePage opening={opening} points={points} />
          </div>
          <Tag className="absolute top-0 right-0">Word</Tag>
          <Tag className="absolute bottom-0 left-[68%]">PowerPoint</Tag>
        </div>
      </div>
    </div>
  );
}
