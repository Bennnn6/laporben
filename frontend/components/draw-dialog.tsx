"use client";

import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { draw, DRAWINGS, newDrawing, type ChartShape, type Drawing } from "@/lib/drawing";
import { toPng } from "@/lib/raster";
import { Button, Field, TextArea, TextInput } from "@/components/ui/controls";

const SHAPES: [ChartShape, string][] = [
  ["batang", "Batang"],
  ["garis", "Garis"],
  ["lingkaran", "Lingkaran"],
];

/** Gambar kecil di tombol pilihan, supaya jenisnya dikenali tanpa membaca. */
const ICONS: Record<Drawing["kind"], string> = {
  grafik: "M4 20h17M7 20v-7h3v7M12 20V6h3v14M17 20v-10h3v10",
  alir: "M8 3h8v4H8zM12 7v3M12 10l5 3.5-5 3.5-5-3.5zM12 17v4",
  blok: "M2 9h5v6H2zM10 9h5v6h-5zM18 9h4v6h-4zM7 12h3M15 12h3",
  pohon: "M9 3h6v4H9zM12 7v4M5 15v-4h14v4M2 15h6v4H2zM16 15h6v4h-6z",
  jadwal: "M3 5h8M3 5v0M9 10h8M13 15h8M3 20h18",
  sebab: "M2 12h15M17 9h5v6h-5zM5 5l4 7M11 5l4 7M5 19l4-7M11 19l4-7",
  usecase: "M5 7a2 2 0 1 0 0-.1M5 9v6M2 11h6M3 20l2-5 2 5M22 8a5 3 0 1 0 0 .1M22 17a5 3 0 1 0 0 .1",
};

export function DrawDialog({
  initial,
  caption: firstCaption,
  isNew,
  onSave,
  onClose,
}: {
  initial: Drawing;
  caption: string;
  isNew: boolean;
  onSave: (drawing: Drawing, image: string, caption: string) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [drawing, setDrawing] = useState(initial);
  const [caption, setCaption] = useState(firstCaption);
  const [failure, setFailure] = useState("");
  /** Tulisan tiap jenis disimpan, supaya mencoba jenis lain tidak menghapusnya. */
  const [kept, setKept] = useState<Partial<Record<Drawing["kind"], Drawing>>>({});
  const titleId = useId();
  const helpId = useId();
  const item = DRAWINGS.find((found) => found.kind === drawing.kind)!;
  const shown = useDeferredValue(drawing);
  const result = useMemo(() => {
    try {
      return { picture: draw(shown), problem: "" };
    } catch (reason) {
      return { picture: null, problem: reason instanceof Error ? reason.message : "Belum bisa digambar." };
    }
  }, [shown]);
  const change = (part: Partial<Drawing>) => setDrawing((before) => ({ ...before, ...part }));

  useEffect(() => dialog.current?.showModal(), []);

  async function save() {
    try {
      const picture = draw(drawing);
      onSave(drawing, await toPng(picture), caption.trim());
      dialog.current?.close();
    } catch (reason) {
      setFailure(reason instanceof Error ? reason.message : "Gambar gagal dibuat. Coba lagi.");
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="m-auto max-h-[94dvh] w-[min(70rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl bg-paper p-5 text-ink shadow-pop backdrop:bg-ink/60 sm:p-7"
      onClose={onClose}
    >
      <div className="mb-4 flex items-start justify-between gap-4">
        <h2 id={titleId} className="text-xl font-bold tracking-tight">
          {isNew ? "Buat grafik atau diagram" : `Ubah ${item.name.toLowerCase()}`}
        </h2>
        <Button kind="quiet" onClick={() => dialog.current?.close()}>
          Tutup
        </Button>
      </div>

      <div role="group" aria-label="Jenis gambar" className="mb-5 grid grid-cols-[repeat(auto-fill,minmax(8.75rem,1fr))] gap-2">
        {DRAWINGS.map(({ kind, name }) => (
          <button
            key={kind}
            type="button"
            aria-pressed={kind === drawing.kind}
            className="flex min-h-12 items-center gap-2 rounded-lg border border-desk-deep px-3 py-2 text-left text-sm leading-tight font-semibold hover:border-soft aria-pressed:border-cover aria-pressed:bg-tint aria-pressed:text-cover"
            onClick={() => {
              if (kind === drawing.kind) return;
              setKept((all) => ({ ...all, [drawing.kind]: drawing }));
              setDrawing(kept[kind] ?? newDrawing(kind));
              if (DRAWINGS.some((found) => found.caption === caption))
                setCaption(DRAWINGS.find((found) => found.kind === kind)!.caption);
            }}
          >
            <svg aria-hidden viewBox="0 0 24 24" className="size-6 shrink-0 fill-none stroke-current stroke-[1.6]">
              <path d={ICONS[kind]} strokeLinejoin="round" strokeLinecap="round" />
            </svg>
            {name}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="space-y-4">
          {drawing.kind === "grafik" && (
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">Bentuk grafik</legend>
              <div className="flex flex-wrap gap-2">
                {SHAPES.map(([shape, name]) => (
                  <Button
                    key={shape}
                    aria-pressed={drawing.shape === shape}
                    className="aria-pressed:border-cover aria-pressed:bg-tint aria-pressed:text-cover"
                    onClick={() => change({ shape })}
                  >
                    {name}
                  </Button>
                ))}
              </div>
            </fieldset>
          )}
          <div>
            <label htmlFor={`${helpId}-isi`} className="mb-1.5 block text-sm font-semibold">
              {drawing.kind === "grafik" ? "Data" : "Isi diagram"}
            </label>
            <p id={helpId} className="mb-2 text-sm leading-relaxed text-soft">
              {item.help}
            </p>
            <TextArea
              id={`${helpId}-isi`}
              aria-describedby={helpId}
              autoFocus
              spellCheck={false}
              className="min-h-48"
              value={drawing.text}
              onChange={(event) => {
                setFailure("");
                change({ text: event.target.value });
              }}
            />
            <div className="mt-1.5 flex flex-wrap gap-1">
              <Button kind="quiet" onClick={() => change({ text: "" })} disabled={!drawing.text}>
                Kosongkan
              </Button>
              <Button kind="quiet" onClick={() => change({ text: item.example })} disabled={drawing.text === item.example}>
                Pakai contoh
              </Button>
            </div>
          </div>
          {drawing.kind === "grafik" && drawing.shape !== "lingkaran" && (
            <Field label="Judul sumbu tegak" hint="Sebutkan satuannya, misalnya RSSI (dBm).">
              <TextInput value={drawing.axis} onChange={(event) => change({ axis: event.target.value })} />
            </Field>
          )}
          {drawing.kind === "jadwal" && (
            <Field label="Satuan waktu" hint="Misalnya Minggu, Bulan, atau Hari.">
              <TextInput value={drawing.axis} onChange={(event) => change({ axis: event.target.value })} />
            </Field>
          )}
          <Field label="Keterangan gambar" hint="Nomornya diisi otomatis.">
            <TextInput value={caption} onChange={(event) => setCaption(event.target.value)} />
          </Field>
        </div>

        <div>
          <div className="grid min-h-64 place-items-center rounded-lg border border-desk-deep bg-white p-3">
            {result.picture ? (
              // eslint-disable-next-line @next/next/no-img-element -- gambar dibuat di browser
              <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.picture.svg)}`}
                alt={`Pratinjau ${item.name.toLowerCase()}`}
                className="max-h-[60dvh] w-full object-contain"
              />
            ) : (
              <p role="status" className="max-w-sm px-4 text-center text-soft">
                {result.problem}
              </p>
            )}
          </div>
          {failure && (
            <p role="alert" className="mt-3 text-pen">
              {failure}
            </p>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => dialog.current?.close()}>Batal</Button>
            <Button kind="primary" disabled={!result.picture} onClick={() => void save()}>
              {isNew ? "Taruh di laporan" : "Simpan perubahan"}
            </Button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
