import Link from "next/link";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Start } from "@/components/start/start";

const REPO = "https://github.com/Bennnn6/laporben";

const RULES: [string, string][] = [
  ["Margin dan huruf", "A4 dengan margin dan ukuran huruf sesuai jenis laporannya."],
  ["Nomor", "Bab, subbab, gambar, tabel, dan rumus bernomor sendiri dan ikut berubah saat dipindah."],
  ["Halaman awal", "Lembar pengesahan, abstrak, kata pengantar, dan daftar isi tinggal dicentang."],
  ["Tabel, grafik, dan diagram", "Pilih tabel siap pakai, atau tulis datanya dan gambarnya langsung jadi."],
  ["Daftar pustaka", "Cari judulnya atau tempel DOI, lalu tersusun dalam IEEE atau APA."],
  ["Slide", "Tujuh desain PowerPoint yang isinya diambil dari laporan yang sama."],
];

const SAMPLES: [id: string, name: string][] = [
  ["tubes", "Tugas besar"],
  ["praktikum", "Praktikum"],
  ["kp", "Kerja praktik"],
  ["capstone", "Capstone CD-3"],
];

const NAV = "flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-soft hover:text-ink";

export default function Home() {
  return (
    <>
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <span className="text-lg font-bold tracking-tight">LaporBen</span>
          <nav aria-label="Utama" className="-mr-3 flex items-center">
            <a href="#template" className={NAV}>
              Template
            </a>
            <a href="#contoh" className={NAV}>
              Contoh jadi
            </a>
            <a href={REPO} className={`${NAV} max-sm:hidden`}>
              GitHub
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
        <Start>
          <HowItWorks />
        </Start>

        <section
          id="contoh"
          className="mt-20 grid scroll-mt-6 gap-x-16 gap-y-8 border-t border-line pt-12 sm:mt-28 lg:grid-cols-[4fr_8fr]"
        >
          <div>
            <h2 className="text-3xl leading-tight font-bold tracking-tight text-balance">
              Yang tidak perlu kamu atur sendiri
            </h2>
            <p className="mt-4 text-soft">Lihat hasilnya di laporan contoh:</p>
            <ul className="mt-2">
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
          <dl className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
            {RULES.map(([term, detail]) => (
              <div key={term}>
                <dt className="font-bold">{term}</dt>
                <dd className="mt-1 leading-relaxed text-soft">{detail}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="border-t border-line bg-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-x-12 gap-y-4 px-5 py-10 sm:px-8">
          <p className="max-w-[64ch] text-sm leading-relaxed text-soft">
            Tanpa akun dan gratis. Laporanmu tersimpan di browser ini, dan dikirim ke server hanya
            untuk membuat pratinjau dan file. Pencarian pustaka memakai data Crossref.
          </p>
          <a href={REPO} className="py-1 text-sm font-semibold underline underline-offset-4">
            Lihat kodenya di GitHub
          </a>
        </div>
      </footer>
    </>
  );
}
