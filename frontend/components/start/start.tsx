"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { listReports, removeReport, type Shelved } from "@/lib/library";
import { isReportFile, leaveFile } from "@/lib/pending";
import type { Campus } from "@/lib/templates";
import { readProfile, rememberProfile } from "@/lib/use-draft";
import { Gallery } from "./gallery";

const DATE = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });

function Shelf({ reports, onRemove }: { reports: Shelved[]; onRemove: (id: string) => void }) {
  const [asking, setAsking] = useState("");
  return (
    <section aria-labelledby="rak" className="mt-12">
      <h2 id="rak" className="text-2xl font-bold tracking-tight">
        Laporan saya
      </h2>
      <ul className="mt-4 divide-y divide-desk rounded-xl bg-paper shadow-sheet">
        {reports.map(({ id, title, kind, updated }) => (
          <li key={id} className="flex flex-wrap items-center gap-x-4 px-2 py-1.5 sm:px-3">
            <Link
              href={`/editor?laporan=${id}`}
              className="min-w-0 flex-1 basis-64 rounded-lg px-3 py-2.5 hover:bg-tint"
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
                  className="min-h-11 rounded-lg px-3 font-semibold hover:bg-tint"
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

const BUTTON =
  "inline-flex min-h-13 cursor-pointer items-center justify-center rounded-xl px-6 text-lg font-semibold";

/** Layar pertama: buka file, tempel teks, atau pilih template. */
export function Start() {
  const router = useRouter();
  const [reports, setReports] = useState<Shelved[]>([]);
  const [campus, setCampus] = useState<Campus>("umum");
  const [over, setOver] = useState(false);
  const [error, setError] = useState("");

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

  return (
    <div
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
      <section
        className={`rounded-2xl px-5 py-12 text-center shadow-sheet sm:py-16 ${over ? "bg-tint-deep" : "bg-paper"}`}
      >
        <h1 className="mx-auto max-w-[16ch] text-[2.6rem] leading-[1.05] font-bold tracking-tight text-balance sm:text-6xl">
          Taruh laporanmu di sini
        </h1>
        <p className="mx-auto mt-4 max-w-[46ch] text-lg leading-relaxed text-soft">
          Kamu lanjut menulis di kertasnya. Margin, nomor bab, daftar isi, dan sitasi kami yang
          urus.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <label
            className={`${BUTTON} bg-cover text-white hover:bg-cover-deep has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cover`}
          >
            Pilih file Word
            <input
              type="file"
              className="sr-only"
              accept=".docx,.laporben,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(event) => open(event.target.files?.[0])}
            />
          </label>
          <Link
            href="/editor?template=tubes&tempel=1"
            className={`${BUTTON} bg-tint text-cover hover:bg-tint-deep`}
          >
            Tempel teks
          </Link>
        </div>
        {error && (
          <p role="alert" className="mt-4 font-medium text-pen">
            {error}
          </p>
        )}
      </section>

      {reports.length > 0 && (
        <Shelf
          reports={reports}
          onRemove={(id) => {
            setReports((shown) => shown.filter((item) => item.id !== id));
            void removeReport(id);
          }}
        />
      )}

      <section aria-labelledby="template" className="mt-12">
        <h2 id="template" className="mb-4 text-2xl font-bold tracking-tight">
          Mulai dari template
        </h2>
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
