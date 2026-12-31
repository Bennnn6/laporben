"use client";

import { ImageOff, ImagePlus } from "lucide-react";
import { useMemo, useState } from "react";
import { useEditor } from "@/components/form/context";
import { compressImage } from "@/lib/images";
import { locate } from "@/lib/paper";
import { addToAppendix, figuresOf } from "@/lib/steps";
import { plain } from "@/lib/text";

const ACCEPT = "image/png,image/jpeg,image/webp";

/** Semua gambar di laporan, dan tempat menaruh banyak gambar sekaligus di lampiran. */
export function FiguresPanel({ onOpen }: { onOpen: (key: string) => void }) {
  const { draft, preview, update, updateWithUndo } = useEditor();
  const figures = useMemo(() => figuresOf(draft), [draft]);
  const labels = { assets: preview?.assets ?? {}, citations: preview?.citations ?? {} };
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);

  async function add(files: File[]) {
    const images = files.filter((file) => file.type.startsWith("image/"));
    if (!images.length) {
      if (files.length) setError("Yang bisa dimasukkan hanya gambar PNG, JPG, atau WebP.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const ready = await Promise.all(images.map((file) => compressImage(file)));
      let target = "";
      updateWithUndo(`${ready.length} gambar masuk ke lampiran.`, (next) => {
        target = addToAppendix(next, ready);
      });
      onOpen(target);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Gambar gagal dibaca.");
    }
    setBusy(false);
  }

  async function fill(id: string, file: File | undefined) {
    if (!file) return;
    try {
      const image = await compressImage(file);
      setError("");
      update((next) => {
        const block = locate(next, id)?.block;
        if (block?.type === "figure") block.image = image;
      }, true);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Gambar gagal dibaca.");
    }
  }

  return (
    <div>
      <label
        className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed px-4 py-6 text-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-cover ${over ? "border-cover bg-tint" : "border-edge hover:bg-well"}`}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOver(false);
          void add([...event.dataTransfer.files]);
        }}
      >
        <ImagePlus aria-hidden className="size-6 text-soft" />
        <span className="font-semibold">{busy ? "Memasukkan…" : "Tambah gambar ke lampiran"}</span>
        <span className="text-sm text-soft">Pilih beberapa sekaligus, atau seret ke sini</span>
        <input
          type="file"
          multiple
          accept={ACCEPT}
          disabled={busy}
          className="sr-only"
          onChange={(event) => {
            void add([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
        />
      </label>
      <p className="mt-2 text-sm text-soft">
        Untuk gambar di dalam bab, klik tempatnya di kertas lalu tekan Gambar di deretan alat.
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-pen">
          {error}
        </p>
      )}

      {figures.length > 0 && (
        <>
          <h2 className="mt-7 flex items-baseline justify-between font-bold">
            Gambar di laporan
            <span className="font-mono text-xs font-normal text-soft">{figures.length}</span>
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-5 max-xl:sm:grid-cols-4">
            {figures.map(({ block, place }) => {
              const caption = plain(block.caption, labels).trim();
              return (
                <li key={block.id} className="min-w-0">
                  {block.image ? (
                    <button
                      type="button"
                      className="block w-full rounded-md text-left"
                      onClick={() => onOpen(`ket:${block.id}`)}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- data URL dari pengguna */}
                      <img
                        src={block.image}
                        alt=""
                        className="aspect-4/3 w-full rounded-md bg-paper object-contain p-1 shadow-sheet hover:shadow-[0_0_0_1px_var(--color-soft)]"
                      />
                      <span className="mt-2 block font-mono text-xs text-soft">
                        {labels.assets[block.id] ?? "Gambar"}
                      </span>
                      <span className="mt-0.5 line-clamp-2 text-sm leading-snug font-medium">
                        {caption || "Belum ada keterangan"}
                      </span>
                      <span className="line-clamp-1 text-xs text-soft">{place}</span>
                    </button>
                  ) : (
                    <label className="block cursor-pointer rounded-md has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-cover">
                      <span className="grid aspect-4/3 w-full place-items-center rounded-md border border-dashed border-edge text-soft hover:bg-well">
                        <ImageOff aria-hidden className="size-5" />
                      </span>
                      <span className="mt-1.5 block text-sm font-semibold underline underline-offset-4">
                        Pilih gambarnya
                      </span>
                      <span className="line-clamp-2 text-xs text-soft">{caption || place}</span>
                      <input
                        type="file"
                        accept={ACCEPT}
                        className="sr-only"
                        onChange={(event) => {
                          void fill(block.id, event.target.files?.[0]);
                          event.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
