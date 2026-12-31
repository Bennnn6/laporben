import Link from "next/link";
import { BeforeAfter } from "@/components/landing/before-after";
import { Start } from "@/components/start/start";

const REPO = "https://github.com/Bennnn6/laporben";

const RULES: [string, string][] = [
  ["Margin dan huruf", "A4 dengan margin dan ukuran huruf sesuai jenis laporannya."],
  ["Nomor", "Bab, subbab, gambar, tabel, dan rumus bernomor sendiri dan ikut berubah saat dipindah."],
  ["Halaman awal", "Lembar pengesahan, abstrak, kata pengantar, dan daftar isi tinggal dicentang."],
  ["Tabel, grafik, dan diagram", "Pilih tabel siap pakai, atau tulis datanya dan gambarnya langsung jadi."],
  ["Daftar pustaka", "Cari judulnya atau tempel DOI, lalu tersusun dalam IEEE atau APA."],
];

const SAMPLES: [id: string, name: string][] = [
  ["tubes", "tugas besar"],
  ["praktikum", "praktikum"],
  ["kp", "kerja praktik"],
  ["capstone", "Capstone CD-3"],
];

export default function Home() {
  return (
    <>
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <span className="text-xl font-bold tracking-tight">LaporBen</span>
        <Link
          href="/editor?contoh=tubes"
          className="flex min-h-11 items-center font-semibold underline-offset-4 hover:underline"
        >
          Lihat contoh jadi
        </Link>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <Start />

        <section className="mt-20 grid items-center gap-x-14 gap-y-10 lg:grid-cols-[5fr_6fr]">
          <div>
            <h2 className="text-3xl leading-tight font-bold tracking-tight text-balance sm:text-4xl">
              Kamu menulis isinya, tampilannya beres sendiri
            </h2>
            <dl className="mt-7 space-y-5">
              {RULES.map(([term, detail]) => (
                <div key={term}>
                  <dt className="font-semibold">{term}</dt>
                  <dd className="mt-0.5 max-w-[46ch] leading-relaxed text-soft">{detail}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-7 leading-relaxed">
              Buka contoh{" "}
              {SAMPLES.map(([id, name], index) => (
                <span key={id}>
                  {index > 0 && (index === SAMPLES.length - 1 ? ", atau " : ", ")}
                  <Link
                    href={`/editor?contoh=${id}`}
                    className="font-semibold text-cover underline underline-offset-4"
                  >
                    {name}
                  </Link>
                </span>
              ))}
              . Laporan yang sudah jadi juga bisa diubah menjadi slide PowerPoint.
            </p>
          </div>
          <BeforeAfter />
        </section>
      </main>

      <footer className="bg-ink text-white [&_:focus-visible]:outline-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-x-12 gap-y-5 px-5 py-10 sm:px-8">
          <p className="max-w-[60ch] leading-relaxed text-white/85">
            Tanpa akun dan gratis. Laporanmu tersimpan di browser ini, dan dikirim ke server hanya
            untuk membuat pratinjau dan file. Pencarian pustaka memakai data Crossref.
          </p>
          <a href={REPO} className="py-2 font-semibold underline underline-offset-4">
            Lihat kodenya di GitHub
          </a>
        </div>
      </footer>
    </>
  );
}
