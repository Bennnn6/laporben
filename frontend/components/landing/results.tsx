import { Download } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import report from "@/public/contoh/hasil.webp";
import cover from "@/public/contoh/sampul.webp";
import chart from "@/public/contoh/slide-hasil.webp";
import title from "@/public/contoh/slide-judul.webp";

const SAMPLES: [id: string, name: string][] = [
  ["tubes", "Tugas besar"],
  ["praktikum", "Praktikum"],
  ["kp", "Kerja praktik"],
  ["capstone", "Capstone CD-3"],
];

function Result({
  name,
  detail,
  file,
  action,
  pages,
  sizes,
  className,
}: {
  name: string;
  detail: string;
  file: string;
  action: string;
  pages: { image: StaticImageData; alt: string }[];
  sizes: string;
  className: string;
}) {
  return (
    <figure className="flex flex-col overflow-hidden rounded-xl border border-line bg-paper">
      <div className={`grid grow content-center gap-3 bg-well p-4 sm:gap-5 sm:p-7 ${className}`}>
        {pages.map(({ image, alt }) => (
          <Image key={image.src} src={image} alt={alt} sizes={sizes} className="w-full shadow-sheet" />
        ))}
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line p-4 sm:px-6">
        <span>
          <span className="block font-bold">{name}</span>
          <span className="text-sm text-soft">{detail}</span>
        </span>
        <a
          href={file}
          download
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-edge px-4 text-sm font-semibold hover:bg-well"
        >
          <Download aria-hidden className="size-4" />
          {action}
        </a>
      </figcaption>
    </figure>
  );
}

/** Halaman dan slide asli dari file unduhan. Gambarnya dibuat `backend/scripts/build_showcase.py`. */
export function Results() {
  return (
    <section aria-labelledby="hasil" id="contoh" className="mt-20 scroll-mt-6 sm:mt-28">
      <h2 id="hasil" className="text-3xl font-bold tracking-tight">
        Satu draf, dua file seperti ini
      </h2>
      <p className="mt-2 max-w-[60ch] text-soft">
        Gambar ini diambil langsung dari file hasil unduhan. Nama dan angkanya hanya ilustrasi.
      </p>
      <div className="mt-6 grid gap-5 lg:grid-cols-[8fr_5fr]">
        <Result
          name="Laporan Word"
          detail="Sampul, nomor bab, tabel, dan gambar sudah tersusun"
          file="/contoh/laporan-contoh.docx"
          action="Unduh contoh Word"
          sizes="(min-width: 1024px) 320px, 45vw"
          className="grid-cols-2"
          pages={[
            { image: cover, alt: "Sampul laporan tugas besar dengan logo, nama anggota, dan nama dosen" },
            { image: report, alt: "Halaman Bab IV berisi tabel hasil pengukuran dan grafik RSSI terhadap jarak" },
          ]}
        />
        <Result
          name="Slide PowerPoint"
          detail="Isinya dari laporan yang sama"
          file="/contoh/slide-contoh.pptx"
          action="Unduh contoh slide"
          sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 90vw"
          className="sm:max-lg:grid-cols-2"
          pages={[
            { image: title, alt: "Slide judul dengan desain Kampus" },
            { image: chart, alt: "Slide analisis dengan grafik di kiri dan tiga poin di kanan" },
          ]}
        />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-6">
        <p className="text-soft">Buka contohnya di editor:</p>
        <ul className="flex flex-wrap gap-x-5">
          {SAMPLES.map(([id, name]) => (
            <li key={id}>
              <Link
                href={`/editor?contoh=${id}`}
                className="inline-flex min-h-11 items-center font-semibold underline decoration-edge decoration-2 underline-offset-4 hover:decoration-ink"
              >
                {name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
