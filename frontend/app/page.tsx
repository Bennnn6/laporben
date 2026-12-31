import type { Metadata } from "next";
import Link from "next/link";
import { Features } from "@/components/landing/features";
import { Questions } from "@/components/landing/questions";
import { Results } from "@/components/landing/results";
import { Start } from "@/components/start/start";

const REPO = "https://github.com/Bennnn6/laporben";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const NAV = "flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-soft hover:text-ink";

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-line bg-paper">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" className="rounded-md py-2 text-lg font-bold tracking-tight">
            LaporBen
          </Link>
          <nav aria-label="Utama" className="flex items-center">
            <a href="#contoh" className={`${NAV} max-md:hidden`}>
              Contoh jadi
            </a>
            <a href="#fitur" className={`${NAV} max-sm:hidden`}>
              Fitur
            </a>
            <a href="#tanya" className={`${NAV} max-md:hidden`}>
              Tanya jawab
            </a>
            <a
              href="#template"
              className="ml-2 flex min-h-11 items-center rounded-lg bg-cover px-4 text-sm font-semibold text-white hover:bg-cover-deep"
            >
              Pilih template
            </a>
          </nav>
        </div>
      </header>

      <main className="overflow-x-clip pb-24 sm:pb-32">
        <Start />
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <Results />
          <Features />
          <Questions />
        </div>
      </main>

      <footer className="board text-white">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
          <p className="text-3xl text-balance leading-tight font-bold tracking-tight sm:text-4xl">
            Laporanmu bisa mulai hari ini.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href="#template"
              className="inline-flex min-h-12 items-center rounded-lg bg-white px-5 font-semibold text-board hover:bg-tint"
            >
              Mulai dari template
            </a>
            <Link
              href="/editor?template=kosong"
              className="inline-flex min-h-12 items-center rounded-lg border border-white/45 px-5 font-semibold hover:bg-white/10"
            >
              Mulai dari kertas kosong
            </Link>
          </div>
          <div className="mt-14 flex flex-wrap items-start justify-between gap-x-12 gap-y-4 border-t border-white/20 pt-6 text-sm">
            <p className="max-w-[64ch] leading-relaxed text-white/85">
              Laporanmu tersimpan di browser ini, dan dikirim ke server hanya untuk membuat pratinjau
              dan file. Pencarian pustaka memakai data Crossref.
            </p>
            <a href={REPO} className="py-1 font-semibold underline underline-offset-4">
              Lihat kodenya di GitHub
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
