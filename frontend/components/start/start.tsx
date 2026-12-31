"use client";

import { Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Demo, SAMPLE } from "@/components/landing/demo";
import { Button, Tag } from "@/components/ui/controls";
import { listReports, removeReport, type Shelved } from "@/lib/library";
import { isReportFile, leaveFile, leavePoints } from "@/lib/pending";
import type { Campus } from "@/lib/templates";
import { readProfile, rememberProfile } from "@/lib/use-draft";
import { Gallery } from "./gallery";

const DATE = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });

function Shelf({ reports, onRemove }: { reports: Shelved[]; onRemove: (id: string) => void }) {
  const [asking, setAsking] = useState("");
  return (
    <section aria-labelledby="rak" className="mt-14">
      <h2 id="rak" className="text-2xl font-bold tracking-tight">
        Laporan saya
      </h2>
      <ul className="mt-4 divide-y divide-line rounded-lg bg-paper shadow-sheet">
        {reports.map(({ id, title, kind, updated }) => (
          <li key={id} className="flex flex-wrap items-center gap-x-4 px-2 py-1.5 sm:px-3">
            <Link
              href={`/editor?laporan=${id}`}
              className="min-w-0 flex-1 basis-64 rounded-lg px-3 py-2.5 hover:bg-well"
            >
              <span className="block truncate font-semibold">{title || "Laporan tanpa judul"}</span>
              <span className="text-sm text-soft">
                {kind}, diubah {DATE.format(updated)}
              </span>
            </Link>
            {asking === id ? (
              <span className="flex items-center gap-1 text-sm max-sm:w-full max-sm:justify-end">
                Hapus selamanya?
                <button
                  type="button"
                  className="min-h-11 rounded-lg px-3 font-semibold text-pen hover:bg-pen/8"
                  onClick={() => onRemove(id)}
                >
                  Hapus
                </button>
                <button
                  type="button"
                  className="min-h-11 rounded-lg px-3 font-semibold hover:bg-well"
                  onClick={() => setAsking("")}
                >
                  Batal
                </button>
              </span>
            ) : (
              <button
                type="button"
                className="min-h-11 rounded-lg px-3 text-sm font-semibold text-soft hover:bg-pen/8 hover:text-pen"
                aria-label={`Hapus ${title || "laporan tanpa judul"}`}
                onClick={() => setAsking(id)}
              >
                Hapus
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

const ACCEPT =
  ".docx,.laporben,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Lencana di bawah tombol. Isinya harus benar-benar dikerjakan aplikasinya. */
const BADGES = ["Auto-Margin 4-3-3-3", "Daftar Isi Otomatis", "Export .DOCX + .PPTX"];

/** Layar pertama: coba mengetik, buka file, tempel teks, atau pilih template. */
export function Start({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [reports, setReports] = useState<Shelved[]>([]);
  const [campus, setCampus] = useState<Campus>("umum");
  const [over, setOver] = useState(false);
  const [error, setError] = useState("");
  const [points, setPoints] = useState(SAMPLE);

  useEffect(() => {
    listReports().then(setReports, () => {});
    void readProfile().then((profile) => {
      if (profile.campus) setCampus(profile.campus);
    });
  }, []);

  function open(file: File | undefined) {
    if (!file) return;
    if (!isReportFile(file)) {
      setError("Yang bisa dibuka hanya file Word (.docx) dan draf LaporBen.");
      return;
    }
    leaveFile(file);
    router.push("/editor?buka=word");
  }

  /** Contoh yang belum diubah tidak ikut, supaya laporannya mulai dari kertas bersih. */
  function begin() {
    if (points.title !== SAMPLE.title || points.text !== SAMPLE.text) leavePoints(points);
    router.push("/editor?template=tubes");
  }

  return (
    <div
      className="relative"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        open(event.dataTransfer.files[0]);
      }}
    >
      {over && (
        <p className="pointer-events-none fixed inset-4 z-30 grid place-items-center rounded-xl border-2 border-dashed border-cover bg-tint/95 text-xl font-bold">
          Lepaskan untuk membuka laporannya
        </p>
      )}
      <section className="grid gap-x-12 gap-y-6 pt-10 pb-10 sm:pt-16 lg:grid-cols-[7fr_5fr] lg:items-end">
        <h1 className="text-[2.1rem] leading-[1.12] font-bold tracking-[-0.03em] text-balance sm:text-5xl sm:leading-[1.08]">
          Ketik poinnya, jadi laporan &amp; slide standar kampus dalam hitungan detik.
        </h1>
        <div>
          <p className="max-w-[46ch] text-lg leading-relaxed text-soft">
            Tulis sekali, unduh laporan Word dan slide PowerPoint. Margin, nomor bab, daftar isi,
            dan sitasinya sudah rapi.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button kind="primary" className="min-h-12 px-5 text-base!" onClick={begin}>
              Buat laporan sekarang
            </Button>
            <label className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-edge bg-paper px-5 font-semibold hover:bg-well has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-cover">
              <Upload aria-hidden className="size-4" />
              Buka file Word
              <input
                type="file"
                className="sr-only"
                accept={ACCEPT}
                onChange={(event) => open(event.target.files?.[0])}
              />
            </label>
          </div>
          {error && (
            <p role="alert" className="mt-3 font-medium text-pen">
              {error}
            </p>
          )}
        </div>
      </section>

      <Demo value={points} onChange={setPoints} onStart={begin} />
      <ul aria-label="Yang dikerjakan otomatis" className="mt-4 flex flex-wrap gap-2">
        {BADGES.map((badge) => (
          <li key={badge}>
            <Tag className="rounded-full! px-3! py-1!">{badge}</Tag>
          </li>
        ))}
      </ul>

      {reports.length > 0 && (
        <Shelf
          reports={reports}
          onRemove={(id) => {
            setReports((shown) => shown.filter((item) => item.id !== id));
            void removeReport(id);
          }}
        />
      )}

      {children}

      <section aria-labelledby="template" className="mt-20 scroll-mt-6 sm:mt-28">
        <h2 id="template" className="text-3xl font-bold tracking-tight">
          Pilih jenis laporannya
        </h2>
        <p className="mt-2 mb-6 max-w-[60ch] text-soft">
          Susunan bab, sampul, dan marginnya langsung terpasang. Sudah punya teksnya?{" "}
          <Link
            href="/editor?template=tubes&tempel=1"
            className="font-semibold text-ink underline underline-offset-4"
          >
            Tempel saja
          </Link>
          , babnya dikenali otomatis.
        </p>
        <Gallery
          campus={campus}
          onCampus={(next) => {
            setCampus(next);
            void rememberProfile({ campus: next });
          }}
          onPick={async (item) => {
            // Kampus dibaca lagi saat drafnya dibuat, jadi harus tersimpan dulu.
            await rememberProfile({ campus });
            router.push(`/editor?template=${item.id}`);
          }}
        />
      </section>
    </div>
  );
}
