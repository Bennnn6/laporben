"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const pt = (size: number) => `calc(var(--pt) * ${size})`;
const cm = (size: number) => `calc(var(--cm) * ${size})`;

function Chart({ className }: { className: string }) {
  return (
    <Image
      src="/contoh-grafik.png"
      alt="Grafik RSSI yang turun dari -40 dBm di 1 meter ke -74 dBm di 15 meter"
      width={1088}
      height={629}
      priority
      className={`h-auto ${className}`}
    />
  );
}

/** Coretan pena merah di pinggir, seperti catatan dosen pembimbing. */
function Note({ top, children }: { top: number; children: React.ReactNode }) {
  return (
    <span
      className="absolute w-[20%] -rotate-2 leading-tight font-semibold text-pen italic"
      style={{ top: cm(top), right: cm(0.7), fontSize: `max(0.7rem, ${pt(11.5)})` }}
    >
      {children}
    </span>
  );
}

const Slip = ({ children }: { children: React.ReactNode }) => (
  <span className="decoration-pen decoration-wavy underline underline-offset-3">{children}</span>
);

function RawDraft() {
  return (
    <div
      className="absolute inset-0"
      style={{ fontFamily: "Carlito, sans-serif", fontSize: pt(13), lineHeight: 1.25, padding: `${cm(1.6)} ${cm(5.6)} 0 ${cm(1.5)}` }}
    >
      <p style={{ fontSize: pt(15) }}>
        <Slip>analisis kuat sinyal</Slip>
      </p>
      <p style={{ marginTop: cm(0.5) }}>
        Pola penurunan RSSI pada <Slip>gambar di bawah</Slip> mengikuti model{" "}
        <Slip>log-distance</Slip>. Regresi menghasilkan eksponen <Slip>path loss</Slip> 2,90, lebih
        besar daripada nilai ruang bebas <Slip>(Rappaport)</Slip>.
      </p>
      <p style={{ marginTop: cm(0.5) }}>
        Selisih itu menunjukkan adanya redaman tambahan dari partisi dan lemari di laboratorium.
      </p>
      <Chart className="mt-[3cqw] w-[82%]" />
      <p style={{ marginTop: cm(0.2) }}>
        <Slip>grafik RSSI</Slip>
      </p>
      <Note top={1.6}>Subbab belum bernomor</Note>
      <Note top={3.9}>Istilah asing dimiringkan, sitasi pakai nomor</Note>
      <Note top={8.6}>Rata kanan-kiri, margin kiri 4 cm</Note>
      <Note top={13.9}>Gambar 4 berapa?</Note>
    </div>
  );
}

function Finished() {
  return (
    <div
      style={{ fontFamily: "Tinos, serif", fontSize: pt(12), lineHeight: 1.72, padding: `${cm(2.4)} ${cm(3)} ${cm(2)} ${cm(4)}` }}
    >
      <p className="font-bold">4.2&ensp;Analisis Kuat Sinyal</p>
      <p className="text-justify" style={{ textIndent: cm(1) }}>
        Pola penurunan RSSI pada Gambar 4.1 mengikuti model <em>log-distance</em>. Regresi
        menghasilkan eksponen <em>path loss</em> 2,90, lebih besar daripada nilai ruang bebas [1].
      </p>
      <p className="text-justify" style={{ textIndent: cm(1) }}>
        Selisih itu menunjukkan adanya redaman tambahan dari partisi dan lemari di laboratorium.
      </p>
      <Chart className="mt-[2cqw] w-full" />
      <p className="text-center" style={{ fontSize: pt(11) }}>
        <b>Gambar 4.1</b> RSSI terhadap jarak dan model <em>log-distance</em>
      </p>
      <p className="text-center" style={{ marginTop: cm(1.5) }}>
        14
      </p>
    </div>
  );
}

/** Lembar yang sama sebelum dan sesudah diformat. Sekali tampil, lalu dikendalikan pembaca. */
export function BeforeAfter() {
  const [done, setDone] = useState(false);

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => setDone(true), calm ? 0 : 1400);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div>
      <div className="sheet overflow-hidden rounded-xs">
        <div className="sheet-page" style={{ minHeight: 0 }}>
          <div aria-hidden={done} inert={done}>
            <RawDraft />
          </div>
          <div
            aria-hidden={!done}
            className="wipe relative bg-white"
            style={{ clipPath: done ? "inset(0 0 0 0)" : "inset(0 0 100% 0)" }}
          >
            <Finished />
          </div>
        </div>
      </div>
      <div className="mt-4 flex justify-center">
        <div role="group" aria-label="Tampilan lembar" className="flex rounded-full bg-ink p-1 text-white shadow-sheet">
          {[
            { label: "Draf", value: false },
            { label: "Hasil", value: true },
          ].map(({ label, value }) => (
            <button
              key={label}
              type="button"
              aria-pressed={done === value}
              className="min-h-10 min-w-22 rounded-full px-4 text-sm font-semibold aria-pressed:bg-marker aria-pressed:text-ink"
              onClick={() => setDone(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
