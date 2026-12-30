"use client";

import Image from "next/image";
import { useState } from "react";

const SENTENCES = [
  {
    report: (
      <>
        Pola penurunan RSSI pada Gambar 4.1 mengikuti model <em>log-distance</em>.
      </>
    ),
    slide: "Pola penurunan RSSI mengikuti model log-distance",
  },
  {
    report: (
      <>
        Regresi menghasilkan eksponen <em>path loss</em> 2,90, lebih besar daripada nilai ruang
        bebas.
      </>
    ),
    slide: "Regresi menghasilkan eksponen path loss 2,90, lebih besar daripada nilai ruang bebas",
  },
  {
    report: "Selisih itu menunjukkan adanya redaman tambahan dari partisi dan lemari di laboratorium.",
    slide:
      "Selisih itu menunjukkan adanya redaman tambahan dari partisi dan lemari di laboratorium",
  },
];

const pt = (size: number) => `calc(var(--pt) * ${size})`;

export function LinkedDemo() {
  const [active, setActive] = useState(1);
  const sentence = (index: number, side: "report" | "slide") => (
    // Elemen <button> selalu berupa kotak, sehingga kalimatnya tidak bisa mengalir di paragraf.
    <span
      role="button"
      tabIndex={0}
      aria-pressed={active === index}
      className={`cursor-pointer ${active === index ? "marker" : ""}`}
      onClick={() => setActive(index)}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        setActive(index);
      }}
      onMouseEnter={() => setActive(index)}
    >
      {SENTENCES[index][side]}
    </span>
  );

  return (
    <div className="relative lg:pr-[30%] lg:pb-10">
      <div className="sheet">
        <div
          className="sheet-page"
          style={{
            minHeight: 0,
            padding: `calc(var(--cm) * 1.6) calc(var(--cm) * 3) calc(var(--cm) * 1.2) calc(var(--cm) * 4)`,
            fontFamily: "Tinos, serif",
            fontSize: pt(12),
            lineHeight: 1.72,
          }}
        >
          <p className="font-bold">4.2&ensp;Analisis Kuat Sinyal</p>
          <p className="text-justify" style={{ textIndent: "calc(var(--cm) * 1)" }}>
            {sentence(0, "report")} {sentence(1, "report")} {sentence(2, "report")}
          </p>
          <Image
            src="/contoh-grafik.png"
            alt="Grafik RSSI yang turun dari -40 dBm di 1 meter ke -74 dBm di 15 meter"
            width={1088}
            height={629}
            priority
            className="mt-[2cqw] h-auto w-full"
          />
          <p className="text-center" style={{ fontSize: pt(11) }}>
            <b>Gambar 4.1</b> RSSI terhadap jarak dan model <em>log-distance</em>
          </p>
        </div>
      </div>
      <div className="sheet mt-5 lg:absolute lg:right-0 lg:bottom-0 lg:mt-0 lg:w-[62%]">
        <div
          className="slide-page bg-white"
          style={{ fontFamily: "Carlito, Calibri, sans-serif" }}
        >
          <p
            className="absolute font-bold text-cover"
            style={{ left: "6%", top: "9%", fontSize: pt(34) }}
          >
            Analisis Kuat Sinyal
          </p>
          <Image
            src="/contoh-grafik.png"
            alt=""
            width={1088}
            height={629}
            className="absolute h-auto"
            style={{ left: "6%", top: "25%", width: "52%" }}
          />
          <ul
            className="absolute list-disc marker:text-cover"
            style={{ left: "64%", top: "24%", width: "31%", fontSize: pt(19), lineHeight: 1.2 }}
          >
            {SENTENCES.map((_, index) => (
              <li key={index} style={{ marginTop: index ? pt(10) : 0 }}>
                {sentence(index, "slide")}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
