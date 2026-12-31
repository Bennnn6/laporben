"use client";

import { MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { searchFeatures, type Feature } from "@/lib/features";
import { Button } from "./ui/controls";

/** Semua fitur, gunanya, dan letaknya. */
export function GuideDialog({
  onShow,
  onClose,
}: {
  onShow: (feature: Feature) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const picked = useRef<Feature | null>(null);
  const [query, setQuery] = useState("");
  useEffect(() => dialog.current?.showModal(), []);
  const groups = searchFeatures(query);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="judul-panduan"
      className="m-auto max-h-[92dvh] w-[min(46rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl bg-paper text-ink shadow-pop backdrop:bg-ink/40"
      onClose={() => {
        onClose();
        if (picked.current) onShow(picked.current);
      }}
    >
      <div className="sticky top-0 z-10 border-b border-line bg-paper p-5 pb-4 sm:px-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="judul-panduan" className="text-xl font-bold tracking-tight">
              Panduan fitur
            </h2>
            <p className="mt-1 text-soft">Tekan Tunjukkan untuk melihat letaknya di layar.</p>
          </div>
          <Button kind="quiet" className="-mr-2" onClick={() => dialog.current?.close()}>
            Tutup
          </Button>
        </div>
        <input
          type="search"
          aria-label="Cari fitur"
          placeholder="Mau melakukan apa? Misalnya tabel atau logo"
          className="mt-4 min-h-11 w-full rounded-lg border border-edge bg-paper px-3.5 text-base placeholder:text-soft"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <div className="px-5 pb-6 sm:px-7">
        {groups.map(({ group, items }) => (
          <section key={group} aria-label={group} className="pt-6">
            <h3 className="font-bold text-cover">{group}</h3>
            <ul className="divide-y divide-line">
              {items.map((feature) => (
                <li key={feature.id} className="flex items-start justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <p className="font-semibold">{feature.name}</p>
                    <p className="mt-0.5 leading-snug text-soft">{feature.use}</p>
                    <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium">
                      <MapPin aria-hidden className="size-4 shrink-0 text-cover" />
                      {feature.where}
                    </p>
                  </div>
                  <Button
                    aria-label={`Tunjukkan ${feature.name}`}
                    onClick={() => {
                      picked.current = feature;
                      dialog.current?.close();
                    }}
                  >
                    Tunjukkan
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!groups.length && (
          <p className="pt-6">Tidak ada fitur untuk “{query.trim()}”. Coba kata lain.</p>
        )}
      </div>
    </dialog>
  );
}

const visible = (spot: string) =>
  [...document.querySelectorAll<HTMLElement>(`[data-fitur="${spot}"]`)].find(
    (item) => item.getClientRects().length > 0,
  );

/** Lingkaran di sekitar letak fitur. Hilang sendiri, atau begitu layarnya disentuh. */
export function Spotlight({ feature, onDone }: { feature: Feature; onDone: () => void }) {
  const [box, setBox] = useState<DOMRect | null>(null);

  useEffect(() => {
    let tries = 0;
    let end: ReturnType<typeof setTimeout>;
    // Halamannya bisa baru dibuka, jadi tempatnya ditunggu sebentar.
    const search = setInterval(() => {
      const item = visible(feature.spot);
      if (!item && ++tries < 30) return;
      clearInterval(search);
      if (!item) return onDone();
      item.scrollIntoView({ block: "nearest", inline: "center" });
      setBox(item.getBoundingClientRect());
      end = setTimeout(onDone, 6000);
      for (const name of ["pointerdown", "keydown", "resize"]) window.addEventListener(name, onDone);
    }, 100);
    return () => {
      clearInterval(search);
      clearTimeout(end);
      for (const name of ["pointerdown", "keydown", "resize"]) window.removeEventListener(name, onDone);
    };
  }, [feature, onDone]);

  if (!box) return null;
  const below = box.bottom < window.innerHeight / 2;
  const width = Math.min(300, window.innerWidth - 24);
  const left = Math.min(Math.max(12, box.left + box.width / 2 - width / 2), window.innerWidth - width - 12);
  return (
    <div className="pointer-events-none fixed inset-0 z-50">
      <span
        aria-hidden
        className="spotlight absolute rounded-xl"
        style={{ left: box.left - 5, top: box.top - 5, width: box.width + 10, height: box.height + 10 }}
      />
      <div
        role="status"
        className="rise absolute rounded-lg bg-ink px-4 py-3 text-sm text-white"
        style={{ left, width, ...(below ? { top: box.bottom + 16 } : { bottom: window.innerHeight - box.top + 16 }) }}
      >
        <p className="font-semibold">{feature.name}</p>
        <p className="mt-0.5 leading-snug text-white/85">{feature.use}</p>
      </div>
    </div>
  );
}
