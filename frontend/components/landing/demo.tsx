"use client";

import { ArrowRight } from "lucide-react";
import { Button, Tag } from "@/components/ui/controls";
import { pointsOf } from "@/lib/steps";
import type { Points } from "@/lib/pending";

const pt = (size: number) => `calc(var(--pt) * ${size})`;
const cm = (size: number) => `calc(var(--cm) * ${size})`;

export const SAMPLE: Points = {
  title: "Pengaruh Jarak terhadap Kuat Sinyal WiFi",
  text: [
    "- Sinyal WiFi di laboratorium melemah saat jarak bertambah.",
    "- RSSI turun dari -40 dBm di 1 meter ke -74 dBm di 15 meter.",
    "- Partisi dan lemari menambah redaman.",
  ].join("\n"),
};

function CoverPage({ title }: { title: string }) {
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
        <p>LAPORAN TUGAS BESAR</p>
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

function ContentPage({ points }: { points: string[] }) {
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
          PENDAHULUAN
        </p>
        <p className="font-bold" style={{ marginTop: cm(0.8) }}>
          1.1&ensp;Latar Belakang
        </p>
        {points.map((point, index) => (
          <p key={index} className="text-justify wrap-anywhere" style={{ textIndent: cm(1) }}>
            {point}
          </p>
        ))}
        <p className="font-bold text-soft" style={{ marginTop: cm(0.6) }}>
          1.2&ensp;Rumusan Masalah
        </p>
        <span className="absolute inset-x-0 text-center" style={{ bottom: cm(1.4), paddingLeft: cm(1) }}>
          1
        </span>
      </div>
    </div>
  );
}

function SlidePage({ points }: { points: string[] }) {
  return (
    <div className="sheet">
      <div
        className="slide-page flex flex-col bg-white text-black"
        style={{ fontFamily: "Carlito, sans-serif", padding: "6% 6.5% 4%" }}
      >
        <p className="font-bold" style={{ fontSize: pt(46), lineHeight: 1.1, color: "#1f458f" }}>
          Latar Belakang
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
  value,
  onChange,
  onStart,
}: {
  value: Points;
  onChange: (value: Points) => void;
  onStart: () => void;
}) {
  const points = pointsOf(value.text);
  const title = value.title.trim() || "Judul laporan";
  return (
    <div className="grid overflow-hidden rounded-xl bg-paper shadow-sheet lg:grid-cols-[5fr_7fr]">
      <div className="flex flex-col p-5 sm:p-7">
        <p className="text-lg font-bold">Coba ketik di sini</p>
        <label className="mt-5 block">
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
            className={`${FIELD} min-h-44 grow resize-none leading-relaxed`}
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
        aria-label={`Pratinjau hasil: sampul dan Bab I berjudul ${title}, ditambah slide Latar Belakang`}
        className="relative overflow-hidden border-line bg-well p-5 max-lg:border-t sm:p-8 lg:border-l"
      >
        <div className="relative mx-auto aspect-[1/0.98] max-w-[38rem]">
          <div className="absolute top-0 left-0 w-[46%]">
            <CoverPage title={title} />
          </div>
          <div className="absolute top-[4%] right-0 w-[55.5%]">
            <ContentPage points={points} />
          </div>
          <div className="absolute bottom-0 left-0 w-[66%] shadow-pop">
            <SlidePage points={points} />
          </div>
          <Tag className="absolute top-0 right-0">.DOCX</Tag>
          <Tag className="absolute bottom-0 left-[68%]">.PPTX</Tag>
        </div>
      </div>
    </div>
  );
}
