import Image from "next/image";
import Link from "next/link";
import { BeforeAfter } from "@/components/landing/before-after";

const REPO = "https://github.com/Bennnn6/laporben";

const SAMPLES = [
  {
    id: "capstone",
    name: "Capstone Design",
    detail: "Dokumen CD-3 dengan tabel pengesahan dan riwayat revisi",
    cover: {
      kind: "DOKUMEN CD-3",
      title: "SISTEM PEMANTAUAN KUALITAS AIR KOLAM IKAN BERBASIS IoT",
    },
  },
  {
    id: "tubes",
    name: "Tugas besar",
    detail: "Laporan kelompok, semua nama dan NIM masuk ke sampul",
    cover: {
      kind: "TUGAS BESAR",
      title: "PENGARUH JARAK TERHADAP KUAT SINYAL WIFI 2,4 GHz",
    },
  },
  {
    id: "kp",
    name: "Kerja praktik",
    detail: "Lembar pengesahan perusahaan dan kampus",
    cover: {
      kind: "LAPORAN KERJA PRAKTIK",
      title: "PEMANTAUAN REDAMAN JARINGAN AKSES FIBER OPTIK GPON",
    },
  },
  {
    id: "praktikum",
    name: "Praktikum",
    detail: "Lima bab, cocok untuk kampus mana pun",
    cover: { kind: "LAPORAN PRAKTIKUM", title: "PENGARUH JARAK TERHADAP THROUGHPUT WIFI 2,4 GHz" },
  },
];

const RULES: [string, string][] = [
  ["Kertas dan margin", "A4 dengan margin 4-3-3-3 cm, 3-3-3-3 cm, atau 2,54 cm di semua sisi."],
  ["Huruf dan spasi", "Times New Roman 12 atau Arial 11, spasi 1,15 atau 1,5, rata kanan-kiri."],
  ["Nomor halaman", "Sampul tanpa nomor, halaman awal memakai i, isi dimulai dari 1."],
  [
    "Gambar dan tabel",
    "Nomornya mengikuti bab. Keterangan tabel di atas, keterangan gambar di bawah.",
  ],
  ["Daftar pustaka", "IEEE urut kemunculan di teks, APA urut abjad."],
  ["Halaman awal", "Lembar pengesahan, abstrak, dan daftar isi menyesuaikan jenis laporannya."],
];

const DESIGNS: [string, string][] = [
  ["kampus", "Kampus"],
  ["malam", "Malam"],
  ["kartu", "Kartu"],
];

const LINK = "inline-flex min-h-12 items-center rounded-md px-5 font-semibold";

/** Sampul kecil dari CSS, supaya jenis laporannya langsung dikenali. */
function MiniCover({ kind, title }: { kind: string; title: string }) {
  return (
    <div aria-hidden className="sheet rounded-xs">
      <div
        className="sheet-page flex flex-col items-center justify-between text-center"
        style={{ fontFamily: "Tinos, serif", padding: "14cqw 12cqw 12cqw" }}
      >
        <div>
          <p className="font-bold" style={{ fontSize: "5.6cqw" }}>
            {kind}
          </p>
          <p className="mt-[5cqw] leading-snug font-bold" style={{ fontSize: "6.6cqw" }}>
            {title}
          </p>
        </div>
        <Image
          src="/icon.svg"
          alt=""
          width={64}
          height={64}
          unoptimized
          className="h-auto w-[26cqw]"
        />
        <p className="leading-snug font-bold" style={{ fontSize: "4.6cqw" }}>
          PROGRAM STUDI
          <br />
          FAKULTAS
          <br />
          UNIVERSITAS
          <br />
          2026
        </p>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <main>
        <div className="bg-cover text-white [&_:focus-visible]:outline-marker">
          <header className="mx-auto flex max-w-7xl items-center gap-6 px-5 py-5 sm:px-8">
            <span className="mr-auto text-xl font-bold tracking-tight">LaporBen</span>
            <Link href="/editor" className="py-2 font-semibold underline-offset-4 hover:underline">
              Laporan
            </Link>
            <Link href="/editor/slide" className="py-2 font-semibold underline-offset-4 hover:underline">
              Slide
            </Link>
          </header>
          <section className="mx-auto grid max-w-7xl gap-x-14 gap-y-12 px-5 pt-8 sm:px-8 lg:grid-cols-[6fr_7fr] lg:pt-14">
            <div className="lg:pt-6 lg:pb-28">
              <h1 className="max-w-[14ch] text-[2.7rem] leading-[1.04] font-bold tracking-tight text-balance sm:text-6xl xl:text-7xl">
                Dari draf jadi laporan siap kirim.
              </h1>
              <p className="mt-6 max-w-[44ch] text-lg leading-relaxed text-white/90">
                Tulis isinya, atau buka laporan Word yang sudah ada. Margin, nomor bab, daftar isi, sitasi, dan lembar
                pengesahan disusun sesuai format kampus, lalu diunduh lagi sebagai file Word.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/editor" className={`${LINK} bg-marker text-ink hover:bg-[#ffdb2e]`}>
                  Mulai laporan
                </Link>
                <Link
                  href="/editor?buka=word"
                  className={`${LINK} border border-white/50 hover:bg-white/10`}
                >
                  Buka file Word
                </Link>
                <Link
                  href="/editor?contoh=1"
                  className="inline-flex min-h-12 items-center px-2 font-semibold underline underline-offset-4"
                >
                  Lihat contoh jadi
                </Link>
              </div>
            </div>
            <div className="lg:-mb-24">
              <BeforeAfter />
            </div>
          </section>
          <div aria-hidden className="h-10 lg:h-0" />
        </div>

        <div className="bg-paper">
          <section className="bg-desk">
            <div className="mx-auto max-w-7xl px-5 pt-16 pb-20 sm:px-8 lg:pt-44">
              <h2 className="max-w-[22ch] text-3xl font-bold tracking-tight text-balance sm:text-4xl">
                Buka contohnya, lalu ganti dengan isimu
              </h2>
              <ul className="mt-10 grid grid-cols-2 gap-x-5 gap-y-10 sm:gap-x-8 lg:grid-cols-4">
                {SAMPLES.map(({ id, name, detail, cover }) => (
                  <li key={id}>
                    <Link href={`/editor?contoh=${id}`} className="group block">
                      <MiniCover {...cover} />
                      <span className="mt-5 block text-lg font-semibold underline-offset-4 group-hover:underline">
                        {name}
                      </span>
                      <span className="mt-1 block text-soft">{detail}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-10 max-w-[60ch] text-soft">
                Makalah dan tugas akhir juga tersedia di editor. Susunan Telkom University mengikuti
                template fakultasnya, kampus lain memakai susunan umum.
              </p>
            </div>
          </section>

          <section>
            <div className="mx-auto max-w-7xl px-5 pt-20 pb-6 sm:px-8">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Yang tidak perlu kamu atur lagi
              </h2>
              <dl className="mt-10 grid gap-x-12 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
                {RULES.map(([term, detail]) => (
                  <div key={term}>
                    <dt className="text-lg font-semibold">{term}</dt>
                    <dd className="mt-1.5 max-w-[38ch] leading-relaxed text-soft">{detail}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[4fr_7fr] lg:gap-16">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
                Slide, kalau memang perlu
              </h2>
              <p className="mt-4 max-w-[42ch] text-lg leading-relaxed">
                Laporan yang sudah jadi bisa diubah menjadi PowerPoint tanpa menulis ulang. Ada
                tujuh desain, dan kamu yang memilih bab mana yang dipresentasikan.
              </p>
              <Link href="/editor/slide" className={`${LINK} mt-6 border border-soft/60 hover:border-ink`}>
                Buka pembuat slide
              </Link>
            </div>
            <ul className="grid gap-5 sm:grid-cols-2">
              {DESIGNS.map(([id, name], index) => (
                <li key={id} className={index === 0 ? "sm:col-span-2" : ""}>
                  <Image
                    src={`/desain/${id}.webp`}
                    alt={`Contoh slide dengan desain ${name}`}
                    width={800}
                    height={450}
                    className="h-auto w-full shadow-sheet"
                  />
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>

      <footer className="bg-ink text-white [&_:focus-visible]:outline-marker">
        <div className="mx-auto flex max-w-7xl flex-wrap items-start justify-between gap-x-12 gap-y-5 px-5 py-10 sm:px-8">
          <p className="max-w-[58ch] text-white/80">
            Tanpa akun. Drafmu tersimpan di browser ini dan dikirim ke server hanya untuk membuat
            pratinjau dan file. File Word yang kamu buka dibaca di browser.
          </p>
          <a href={REPO} className="font-semibold underline underline-offset-4">
            Lihat kodenya di GitHub
          </a>
        </div>
      </footer>
    </>
  );
}
