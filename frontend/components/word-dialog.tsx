"use client";

import { useEffect, useRef, useState } from "react";
import { REPORT_TYPE_LABELS } from "@/lib/templates";
import { summarize } from "@/lib/import";
import { fromBackup } from "@/lib/library";
import { isBackupFile } from "@/lib/pending";
import type { Opened } from "@/lib/open-word";
import type { Draft } from "@/lib/types";
import { Button } from "./ui/controls";

type State =
  | { kind: "pilih"; error?: string }
  | { kind: "membaca"; name: string }
  | { kind: "hasil"; name: string; opened: Opened };

/** Jendela untuk membuka laporan Word: pilih file, lihat yang terbaca, lalu edit. */
export function WordDialog({
  file,
  hasDraft,
  onOpen,
  onClose,
}: {
  /** File yang dijatuhkan ke halaman, langsung dibaca. */
  file: File | null;
  hasDraft: boolean;
  onOpen: (draft: Draft, notes: string[]) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<State>({ kind: "pilih" });

  async function read(chosen: File) {
    setState({ kind: "membaca", name: chosen.name });
    try {
      if (isBackupFile(chosen)) {
        onOpen(fromBackup(await chosen.text()), []);
        dialog.current?.close();
        return;
      }
      const { openWord } = await import("@/lib/open-word");
      setState({ kind: "hasil", name: chosen.name, opened: await openWord(chosen) });
    } catch (reason) {
      const error = reason instanceof Error ? reason.message : "File ini gagal dibaca.";
      setState({ kind: "pilih", error });
    }
  }

  useEffect(() => {
    dialog.current?.showModal();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- file jatuhan dibaca begitu jendela tampil
    if (file) void read(file);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya saat filenya berganti
  }, [file]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="judul-word"
      className="m-auto max-h-[92dvh] w-[min(42rem,calc(100vw-2rem))] overflow-y-auto rounded-xl bg-paper p-5 text-ink shadow-sheet backdrop:bg-ink/60 sm:p-7"
      onClose={onClose}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id="judul-word" className="text-xl font-bold tracking-tight">
          {state.kind === "hasil" ? "Yang terbaca dari file ini" : "Buka laporan Word"}
        </h2>
        <Button kind="quiet" className="-mt-1.5 -mr-3" onClick={() => dialog.current?.close()}>
          Tutup
        </Button>
      </div>

      {state.kind === "pilih" && (
        <>
          <label
            className="mt-4 grid cursor-pointer place-items-center rounded-lg border-2 border-dashed border-soft/50 px-4 py-10 text-center focus-within:border-cover hover:border-cover hover:bg-tint"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              event.stopPropagation();
              const [dropped] = event.dataTransfer.files;
              if (dropped) void read(dropped);
            }}
          >
            <span className="font-semibold text-cover underline underline-offset-4">
              Pilih file Word (.docx)
            </span>
            <span className="mt-1 text-sm text-soft">atau jatuhkan filenya di sini</span>
            <input
              type="file"
              className="sr-only"
              accept=".docx,.laporben,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(event) => {
                const [chosen] = event.target.files ?? [];
                event.target.value = "";
                if (chosen) void read(chosen);
              }}
            />
          </label>
          {state.error && (
            <p role="alert" className="mt-3 font-medium text-pen">
              {state.error}
            </p>
          )}
          <p className="mt-4 text-sm text-soft">
            Bab, tabel, gambar, rumus, dan daftar pustakanya ikut masuk. File aslimu tidak berubah.
          </p>
        </>
      )}

      {state.kind === "membaca" && (
        <p role="status" className="py-12 text-center">
          Membaca {state.name}…
        </p>
      )}

      {state.kind === "hasil" && (
        <Result
          opened={state.opened}
          hasDraft={hasDraft}
          onOpen={() => {
            onOpen(state.opened.draft, state.opened.notes);
            dialog.current?.close();
          }}
          onBack={() => setState({ kind: "pilih" })}
        />
      )}
    </dialog>
  );
}

function Result({
  opened: { draft, notes, pictures },
  hasDraft,
  onOpen,
  onBack,
}: {
  opened: Opened;
  hasDraft: boolean;
  onOpen: () => void;
  onBack: () => void;
}) {
  const { identity } = draft;
  const authors = [identity.author, ...identity.members.map((member) => member.name)];
  const facts = [
    ["Judul", identity.title.replace(/\*/g, "")],
    ["Jenis", REPORT_TYPE_LABELS[identity.doc_type]],
    ["Penulis", authors.filter(Boolean).join(", ")],
    [
      "Ikut masuk",
      [
        pictures && `${pictures} gambar`,
        draft.references.length && `${draft.references.length} pustaka`,
        identity.logo && "logo",
      ]
        .filter(Boolean)
        .join(", "),
    ],
  ].filter(([, text]) => text);
  return (
    <>
      <dl className="mt-4 grid gap-x-5 gap-y-1.5 sm:grid-cols-[6rem_1fr]">
        {facts.map(([name, text]) => (
          <div key={name} className="contents">
            <dt className="text-soft">{name}</dt>
            <dd className="font-medium max-sm:mb-1.5">{text}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-5 divide-y divide-desk-deep border-y border-desk-deep">
        {summarize(draft.chapters).map(({ title, sections, details }, index) => (
          <li key={index} className="grid gap-x-4 py-2 sm:grid-cols-[1fr_auto]">
            <span className="font-semibold">{title}</span>
            <span className="text-sm text-soft">
              {sections.length > 0 && `${sections.length} subbab, `}
              {details}
            </span>
          </li>
        ))}
      </ul>
      {notes.length > 0 && (
        <div className="mt-5 rounded-md bg-marker/25 px-4 py-3">
          <p className="font-semibold">Perlu kamu lengkapi</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="sticky -bottom-5 -mx-5 mt-6 -mb-5 flex flex-wrap items-center gap-3 border-t border-desk-deep bg-paper px-5 py-4 sm:-bottom-7 sm:-mx-7 sm:-mb-7 sm:px-7">
        <Button kind="primary" onClick={onOpen}>
          Edit laporan ini
        </Button>
        <Button onClick={onBack}>Pilih file lain</Button>
        {hasDraft && (
          <p className="text-sm text-soft">Laporan yang sekarang tetap tersimpan.</p>
        )}
      </div>
    </>
  );
}
