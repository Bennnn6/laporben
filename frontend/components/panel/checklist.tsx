"use client";

import { useDeferredValue, useMemo } from "react";
import { useEditor } from "@/components/form/context";
import { findIssues, progress, type Issue } from "@/lib/checks";
import { Button } from "@/components/ui/controls";
import { isFilled } from "@/lib/draft";
import { guideFor } from "@/lib/guide";
import { locate, ownerOf } from "@/lib/paper";
import { fixWords, misspelled } from "@/lib/tidy";

/** Petunjuk untuk subbab tempat kursor berada. */
function Guidance({ spot }: { spot: string }) {
  const { draft } = useEditor();
  const owner = spot ? ownerOf(spot) : null;
  const place = owner?.kind === "isi" ? locate(draft, owner.id) : undefined;
  if (!place) return null;
  const guide = guideFor(place.section, place.chapter);
  return (
    <section className="mb-6 rounded-lg border border-line bg-desk px-4 py-3.5" aria-label="Petunjuk isi">
      <h2 className="font-bold">{place.section.title || place.chapter.title || "Bagian ini"}</h2>
      <p className="mt-1 text-[0.95rem] leading-relaxed">{guide.ask}</p>
      {guide.example && !place.section.blocks.some(isFilled) && (
        <p className="mt-2 text-sm leading-relaxed text-soft">Contoh: {guide.example}</p>
      )}
    </section>
  );
}

/** Kata tidak baku, dengan tombol untuk menggantinya. */
function Spelling() {
  const { draft, updateWithUndo } = useEditor();
  // Diperiksa setelah pengguna berhenti sebentar, supaya mengetik tetap ringan.
  const settled = useDeferredValue(draft);
  const words = useMemo(() => misspelled(settled), [settled]);
  if (!words.length) return null;
  const fix = (only?: string) =>
    updateWithUndo(only ? `“${only}” sudah diganti.` : "Semua kata tidak baku sudah diganti.", (next) =>
      fixWords(next, only),
    );
  return (
    <section className="mt-6 border-t border-line pt-5" aria-label="Kata tidak baku">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-bold">Kata tidak baku</h2>
        {words.length > 1 && (
          <Button kind="quiet" onClick={() => fix()}>
            Ganti semua
          </Button>
        )}
      </div>
      <ul className="mt-1">
        {words.map(({ from, to, count }) => (
          <li key={from} className="flex min-h-11 items-center justify-between gap-3">
            <span className="min-w-0 wrap-break-word">
              <span className="text-soft line-through">{from}</span> <b>{to}</b>
              {count > 1 && <span className="text-sm text-soft"> ({count} kali)</span>}
            </span>
            <Button kind="quiet" aria-label={`Ganti ${from} dengan ${to}`} onClick={() => fix(from)}>
              Ganti
            </Button>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-sm text-soft">Lewati kalau kata itu bagian dari nama atau judul.</p>
    </section>
  );
}

/** Banyaknya baris yang tampil sebelum daftarnya dilipat. */
const SHOWN = 7;

function Rows({ issues, onOpen }: { issues: Issue[]; onOpen: (issue: Issue) => void }) {
  return (
    <ul>
      {issues.map((issue, index) => (
        <li key={index}>
          <button
            type="button"
            className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-start gap-3 rounded-lg px-2 py-2 text-left hover:bg-well"
            onClick={() => onOpen(issue)}
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              className={`mt-0.5 size-5 shrink-0 fill-none stroke-2 ${issue.blocking ? "stroke-pen" : "stroke-soft"}`}
            >
              <circle cx="12" cy="12" r="9.5" />
            </svg>
            <span>
              {issue.message}
              {issue.blocking && <span className="block text-sm text-pen">Wajib sebelum diunduh</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Checklist({ spot, onOpen }: { spot: string; onOpen: (issue: Issue) => void }) {
  const { draft } = useEditor();
  const issues = findIssues(draft);
  const { done, total } = progress(draft);
  const sorted = [...issues.filter((i) => i.blocking), ...issues.filter((i) => !i.blocking)];
  const rest = sorted.slice(SHOWN);

  return (
    <div>
      <Guidance spot={spot} />
      <h2 className="text-xl leading-tight font-bold tracking-tight">
        {issues.length ? `Tinggal ${issues.length} lagi` : "Siap diunduh"}
      </h2>
      <div
        role="progressbar"
        aria-label="Bagian yang sudah terisi"
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={total}
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-well"
      >
        <div
          className="h-full rounded-full bg-cover transition-[width] motion-reduce:transition-none"
          style={{ width: `${(done / total) * 100}%` }}
        />
      </div>
      <p className="mt-2 mb-3 text-sm text-soft tabular-nums">
        {done} dari {total} bagian sudah terisi
      </p>
      <Rows issues={sorted.slice(0, SHOWN)} onOpen={onOpen} />
      {rest.length > 0 && (
        <details>
          <summary className="flex min-h-11 items-center font-semibold text-cover">
            Lihat {rest.length} lainnya
          </summary>
          <Rows issues={rest} onOpen={onOpen} />
        </details>
      )}
      {!issues.length && (
        <p>Semua bagian sudah terisi. Baca sekali lagi, lalu tekan Unduh Word di atas.</p>
      )}
      <Spelling />
    </div>
  );
}
