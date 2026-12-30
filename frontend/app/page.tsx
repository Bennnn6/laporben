import Image from "next/image";
import Link from "next/link";
import { LinkedDemo } from "@/components/landing/linked-demo";

const RULES: [string, string][] = [
  ["Kertas dan margin", "A4 dengan margin 4-3-3-3 cm, 3-3-3-3 cm, atau 2,54 cm di semua sisi"],
  ["Huruf dan spasi", "Times New Roman 12 atau Arial 11, spasi 1,15 atau 1,5, rata kanan-kiri"],
  ["Nomor halaman", "Sampul tanpa nomor, daftar isi memakai i, isi dimulai dari 1"],
  ["Gambar dan tabel", "Nomor mengikuti bab, misalnya Gambar 4.1. Keterangan tabel di atas, gambar di bawah"],
  ["Daftar pustaka", "IEEE urut kemunculan di teks, APA urut abjad"],
  [
    "Jenis laporan",
    "Tugas besar, makalah, praktikum, Capstone Design, kerja praktik, dan tugas akhir. Susunan Telkom University mengikuti template fakultas",
  ],
  ["Slide", "Rasio 16:9, paling banyak lima poin per slide, teks lengkapnya masuk catatan pembicara"],
];

const DESIGNS: [string, string][] = [
  ["kampus", "Kampus"],
  ["akademik", "Akademik"],
  ["panel", "Panel"],
  ["jurnal", "Jurnal"],
  ["malam", "Malam"],
  ["kartu", "Kartu"],
  ["poster", "Poster"],
];

const LINK = "inline-flex min-h-12 items-center rounded-md px-5 font-semibold";

export default function Home() {
  return (
    <>
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <span className="text-xl font-bold tracking-tight text-cover">LaporBen</span>
        <Link href="/editor" className="py-2 font-semibold underline-offset-4 hover:underline">
          Buka editor
        </Link>
      </header>
      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pt-6 pb-20 sm:px-8 lg:grid-cols-[5fr_7fr] lg:pt-10">
          <div>
            <h1 className="max-w-[19ch] text-4xl leading-[1.08] font-bold tracking-tight sm:text-5xl xl:text-[3.4rem]">
              Dari draf jadi laporan akademik &amp; slide presentasi siap kirim.
            </h1>
            <p className="mt-6 max-w-[46ch] text-lg leading-relaxed">
              Isi draf satu kali. LaporBen menyusun file Word dengan format kampus dan file
              PowerPoint dari kalimat yang sama.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/editor?contoh=1"
                className={`${LINK} bg-cover text-white hover:bg-cover-deep`}
              >
                Coba dengan contoh data
              </Link>
              <Link href="/editor" className={`${LINK} border border-soft/60 hover:border-ink`}>
                Mulai draf kosong
              </Link>
            </div>
          </div>
          <div>
            <LinkedDemo />
            <p className="mt-4 text-soft">
              Klik salah satu kalimat untuk melihat pasangannya di file lain.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 pb-20 sm:px-8">
          <h2 className="text-3xl font-bold tracking-tight">Tujuh desain slide</h2>
          <p className="mt-3 max-w-[56ch] text-lg">
            Isinya tetap sama, tampilannya bisa kamu ganti kapan saja. Warna utamanya bisa
            disesuaikan dengan warna kampus.
          </p>
          <ul className="mt-8 grid gap-x-6 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
            {DESIGNS.map(([id, name]) => (
              <li key={id}>
                <Image
                  src={`/desain/${id}.webp`}
                  alt={`Contoh slide dengan desain ${name}`}
                  width={800}
                  height={450}
                  className="h-auto w-full shadow-sheet"
                />
                <p className="mt-2.5 font-semibold">{name}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-paper">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:grid lg:grid-cols-[5fr_7fr] lg:gap-12">
            <h2 className="max-w-[16ch] text-3xl font-bold tracking-tight text-balance">
              Format yang diatur otomatis
            </h2>
            <dl className="mt-8 divide-y divide-desk-deep lg:mt-0">
              {RULES.map(([term, detail]) => (
                <div key={term} className="grid gap-1 py-4 first:pt-0 sm:grid-cols-[12rem_1fr] sm:gap-6">
                  <dt className="font-semibold">{term}</dt>
                  <dd>{detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>
      <footer className="mx-auto max-w-7xl px-5 py-10 text-soft sm:px-8">
        Tanpa akun. Draf tersimpan di browsermu dan dikirim ke server hanya untuk membuat pratinjau
        dan file.
      </footer>
    </>
  );
}
