"use client";

import { useMemo, useRef, useState } from "react";
import { importInto, parseDraft, promptFor, summarize } from "@/lib/import";
import { Button, TextArea } from "@/components/ui/controls";
import { useEditor } from "./context";

/** Jendela untuk menempel seluruh teks sekaligus, dengan hasil pembacaannya sebelum dimasukkan. */
export function ImportButton({
  label = "Tempel semua isi sekaligus",
  kind,
  className,
  onDone,
}: {
  label?: string;
  kind?: "primary" | "quiet" | "outline";
  className?: string;
  onDone: (chapterId: string) => void;
}) {
  const { draft, updateWithUndo } = useEditor();
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [copied, setCopied] = useState("");
  // Dibaca ulang hanya saat teksnya berubah, supaya ID bloknya tetap.
  const { chapters, references } = useMemo(
    () => parseDraft(text, draft),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [text],
  );
  const prompt = promptFor(draft);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied("Perintah disalin.");
    } catch {
      setCopied("Browser menolak menyalin. Pilih teksnya, lalu tekan Ctrl+C.");
    }
  }

  function submit() {
    const titles = chapters.map((chapter) => chapter.title.toLowerCase());
    let first = "";
    updateWithUndo(
      `${chapters.length} bab dimasukkan.${references.length ? ` ${references.length} pustaka ikut masuk.` : ""}`,
      (next) => {
        importInto(next, structuredClone(chapters), structuredClone(references));
        first = next.chapters.find((c) => titles.includes(c.title.toLowerCase()))?.id ?? "";
      },
    );
    dialog.current?.close();
    setText("");
    onDone(first);
  }

  return (
    <>
      <Button kind={kind} className={className} onClick={() => dialog.current?.showModal()}>
        {label}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby="judul-impor"
        className="m-auto max-h-[92dvh] w-[min(46rem,calc(100vw-2rem))] overflow-y-auto rounded-xl bg-paper p-5 text-ink shadow-sheet backdrop:bg-ink/60 sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="judul-impor" className="text-xl font-bold tracking-tight">
            Tempel semua isi sekaligus
          </h2>
          <Button kind="quiet" className="-mt-1.5 -mr-3" onClick={() => dialog.current?.close()}>
            Tutup
          </Button>
        </div>
        <p className="mt-1 text-soft">
          Salin seluruh isi dari Word atau catatanmu. Judul bab, subbab, daftar, tabel, dan daftar
          pustakanya dikenali otomatis. Kalau isinya punya gambar atau rumus, lebih lengkap pakai
          Buka file Word.
        </p>
        <TextArea
          aria-label="Teks laporan"
          className="mt-4 field-sizing-fixed! h-56 text-sm"
          maxLength={400_000}
          value={text}
          placeholder={
            "BAB I PENDAHULUAN\n1.1 Latar Belakang\nSuhu ruangan server perlu dijaga …\n1.2 Rumusan Masalah\n1. Bagaimana merancang alat pemantau suhu?"
          }
          onChange={(event) => setText(event.target.value)}
        />

        <div aria-live="polite" className="mt-4">
          {chapters.length > 0 ? (
            <>
              <p className="font-semibold">Yang akan dimasukkan</p>
              <ul className="mt-2 divide-y divide-desk-deep border-y border-desk-deep">
                {summarize(chapters).map(({ title, sections, details }, index) => (
                  <li key={index} className="grid gap-x-4 py-2 sm:grid-cols-[1fr_auto]">
                    <span className="min-w-0">
                      <span className="font-semibold">{title}</span>
                      {sections.length > 0 && (
                        <span className="block text-sm text-soft">{sections.join(", ")}</span>
                      )}
                    </span>
                    <span className="text-sm text-soft">{details}</span>
                  </li>
                ))}
              </ul>
              {references.length > 0 && (
                <p className="mt-2 text-sm text-soft">
                  Ditambah {references.length} pustaka. Sitasi seperti [1] ikut tersambung.
                </p>
              )}
            </>
          ) : (
            text.trim() && (
              <p className="rounded-md bg-tint px-4 py-3 text-sm">
                Belum ada judul bab yang terbaca. Tulis judulnya di baris sendiri, misalnya
                &ldquo;BAB I PENDAHULUAN&rdquo;, atau pakai judul yang sama dengan daftar bab di
                editor.
              </p>
            )
          )}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button kind="primary" disabled={chapters.length === 0} onClick={submit}>
            Masukkan ke laporan
          </Button>
          <p className="text-sm text-soft">
            Bisa diurungkan. Bab yang tidak ada di teks tetap aman.
          </p>
        </div>

        <details className="mt-6 border-t border-desk-deep pt-4">
          <summary className="font-semibold">Isinya masih berupa catatan?</summary>
          <p className="mt-2 text-soft">
            Salin perintah ini ke ChatGPT, Gemini, atau Claude bersama catatanmu, lalu tempel
            jawabannya di atas. Periksa lagi hasilnya, dan ikuti aturan dosenmu soal pemakaian AI.
          </p>
          <TextArea
            readOnly
            aria-label="Perintah untuk AI"
            className="mt-3 field-sizing-fixed! h-36 text-sm"
            value={prompt}
          />
          <div className="mt-2 flex items-center gap-3">
            <Button onClick={copyPrompt}>Salin perintah</Button>
            <span role="status" className="text-sm text-soft">
              {copied}
            </span>
          </div>
        </details>
      </dialog>
    </>
  );
}
