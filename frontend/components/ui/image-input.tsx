"use client";

import { useId, useState } from "react";
import { compressImage } from "@/lib/images";

export function ImageInput({
  id,
  value,
  label,
  maxSide,
  onChange,
}: {
  id?: string;
  value: string | null;
  label: string;
  maxSide?: number;
  onChange: (image: string | null) => void;
}) {
  const fallbackId = useId();
  const inputId = id ?? fallbackId;
  const [error, setError] = useState("");

  async function read(file: File | undefined) {
    if (!file) return;
    try {
      setError("");
      onChange(await compressImage(file, { maxSide }));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Gambar gagal dibaca.");
    }
  }

  return (
    <div>
      <div
        className="flex flex-wrap items-center gap-4 rounded-md border border-dashed border-soft/60 bg-paper p-3 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cover"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          void read(event.dataTransfer.files[0]);
        }}
      >
        {value && (
          // eslint-disable-next-line @next/next/no-img-element -- data URL dari pengguna
          <img src={value} alt="" className="max-h-28 max-w-40 rounded-sm object-contain" />
        )}
        <label htmlFor={inputId} className="cursor-pointer py-1 font-semibold text-cover underline">
          {value ? "Ganti gambar" : label}
        </label>
        <input
          id={inputId}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={(event) => {
            void read(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        {value ? (
          <button
            type="button"
            className="py-1 text-sm font-semibold text-pen"
            onClick={() => onChange(null)}
          >
            Hapus gambar
          </button>
        ) : (
          <span className="text-sm text-soft">PNG, JPG, atau WebP. Bisa juga diseret ke sini.</span>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-sm font-medium text-pen">
          {error}
        </p>
      )}
    </div>
  );
}
