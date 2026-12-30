"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { downloadFile, ExportError, type FileKind } from "@/lib/api";
import { findIssues } from "@/lib/checks";
import { hasContent } from "@/lib/draft";
import { toBackup } from "@/lib/library";
import { isReportFile, takeFile, takeQuery } from "@/lib/pending";
import type { Draft } from "@/lib/types";
import { useDraft, type Update } from "@/lib/use-draft";
import { Button } from "./ui/controls";
import { WordDialog } from "./word-dialog";

export type PanelName = "isi" | "periksa" | "format" | "pustaka" | "data";
/** Tempat yang dituju di editor laporan. */
type Target = { key?: string; at?: number; panel?: PanelName; reference?: string };

type WorkspaceValue = {
  draft: Draft;
  saved: boolean;
  update: Update;
  updateWithUndo: (message: string, recipe: (draft: Draft) => void) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** Buka tempat tertentu di editor laporan, dari halaman mana pun. */
  go: (target: Target) => void;
  target: Target | null;
  clearTarget: () => void;
  /** Jendela tempel teks. */
  pasting: boolean;
  setPasting: (open: boolean) => void;
  fail: (message: string) => void;
};

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

export function useWorkspace(): WorkspaceValue {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace harus dipakai di dalam Workspace");
  return value;
}

const ITEM =
  "flex min-h-11 w-full items-center rounded-lg px-3 text-left font-medium whitespace-nowrap hover:bg-tint";

function Menu({
  onWord,
  onPaste,
  onBackup,
}: {
  onWord: () => void;
  onPaste: () => void;
  onBackup: () => void;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const act = (action: () => void) => () => {
    if (menu.current) menu.current.open = false;
    action();
  };
  return (
    <details
      ref={menu}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.currentTarget.open = false;
      }}
    >
      <summary className="flex min-h-11 list-none items-center gap-1.5 rounded-lg px-3 font-semibold whitespace-nowrap hover:bg-tint [&::-webkit-details-marker]:hidden">
        File
        <svg aria-hidden viewBox="0 0 24 24" className="size-4 fill-none stroke-current stroke-2">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="absolute top-full right-0 z-30 mt-1.5 w-max rounded-xl bg-paper p-1.5 text-ink shadow-pop">
        <Link href="/" className={ITEM}>
          Laporan baru atau laporan lain
        </Link>
        <button type="button" className={ITEM} onClick={act(onWord)}>
          Buka file Word
        </button>
        <button type="button" className={ITEM} onClick={act(onPaste)}>
          Tempel teks laporan
        </button>
        <button type="button" className={ITEM} onClick={act(onBackup)}>
          Simpan draf untuk teman sekelompok
        </button>
        <Link href="/editor/slide" className={`${ITEM} sm:hidden`}>
          Buat slide
        </Link>
      </div>
    </details>
  );
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function Workspace({ children }: { children: ReactNode }) {
  const editor = useDraft();
  const { draft, saved, notice, update, updateWithUndo, undo, redo, canUndo, canRedo } = editor;
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [target, setTarget] = useState<Target | null>(null);
  const [word, setWord] = useState<{ file: File | null } | null>(null);
  const [pasting, setPasting] = useState(false);
  const onSlides = pathname === "/editor/slide";

  useEffect(() => {
    // Alamatnya baru terbaca di browser.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (takeQuery("buka") === "word") setWord({ file: takeFile() });
    if (takeQuery("tempel")) setPasting(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 10_000);
    return () => clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "s") {
        event.preventDefault();
        setMessage("Sudah tersimpan otomatis di browser ini.");
        return;
      }
      const field = (event.target as HTMLElement).closest("input, textarea, select");
      if (field && !field.closest("[data-paper]")) return;
      if (key === "y" || (key === "z" && event.shiftKey)) {
        event.preventDefault();
        redo();
      } else if (key === "z") {
        event.preventDefault();
        undo();
      }
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [undo, redo]);

  const go = useCallback(
    (wanted: Target) => {
      setTarget(wanted);
      if (onSlides) router.push("/editor");
    },
    [onSlides, router],
  );
  const clearTarget = useCallback(() => setTarget(null), []);

  const value = useMemo<WorkspaceValue | null>(
    () =>
      draft && {
        draft,
        saved,
        update,
        updateWithUndo,
        undo,
        redo,
        canUndo,
        canRedo,
        go,
        target,
        clearTarget,
        pasting,
        setPasting,
        fail: setError,
      },
    [draft, saved, update, updateWithUndo, undo, redo, canUndo, canRedo, go, target, clearTarget, pasting],
  );

  if (!value || !draft) {
    return <p className="grid min-h-dvh place-items-center text-soft">Membuka laporan…</p>;
  }

  async function download(kind: FileKind) {
    if (!draft) return;
    const blocking = findIssues(draft).find((issue) => issue.blocking);
    if (blocking) {
      if (blocking.place === "pustaka") go({ panel: "pustaka", reference: blocking.target });
      else go({ panel: "periksa", key: blocking.target });
      setError(`${blocking.message}. Isi dulu, lalu unduh lagi.`);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await downloadFile(draft, kind);
      if (kind === "docx")
        setMessage("Laporan diunduh. Kalau Word bertanya soal field, pilih Yes supaya daftar isi terisi.");
    } catch (reason) {
      setError(reason instanceof ExportError ? `${reason.message}.` : "File gagal dibuat.");
    }
    setBusy(false);
  }

  const title = draft.identity.title.replaceAll("*", "").trim();
  const shown = notice ?? (message ? { message, undo: undefined } : null);

  return (
    <WorkspaceContext.Provider value={value}>
      <div
        className="flex h-dvh flex-col overflow-hidden"
        // File laporan boleh dijatuhkan di mana saja, bukan hanya di jendelanya.
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes("Files")) event.preventDefault();
        }}
        onDrop={(event) => {
          if (event.defaultPrevented) return;
          event.preventDefault();
          const [file] = event.dataTransfer.files;
          if (file && isReportFile(file)) setWord({ file });
        }}
      >
        <header className="z-20 flex h-16 shrink-0 items-center gap-1 border-b border-desk-deep bg-paper px-3 sm:gap-2 sm:px-5">
          <Link href="/" className="rounded-lg px-1 py-2 text-lg font-bold tracking-tight">
            LaporBen
          </Link>
          <p className="ml-3 min-w-0 truncate font-medium max-md:hidden">
            {title || "Laporan tanpa judul"}
          </p>
          <p className="shrink-0 text-sm text-soft max-lg:hidden">
            {saved ? "Tersimpan" : "Belum bisa disimpan di browser ini"}
          </p>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <Menu
              onWord={() => setWord({ file: null })}
              onPaste={() => {
                setPasting(true);
                if (onSlides) router.push("/editor");
              }}
              onBackup={() => {
                const name = title.replace(/[^\p{L}\d]+/gu, "-").slice(0, 50) || "laporan";
                save(toBackup(draft), `${name}.laporben`);
                setMessage("Draf disimpan. Temanmu tinggal membukanya di LaporBen lewat Pilih file.");
              }}
            />
            <Link
              href={onSlides ? "/editor" : "/editor/slide"}
              className="flex min-h-11 items-center rounded-lg px-3 font-semibold whitespace-nowrap hover:bg-tint max-sm:hidden"
            >
              {onSlides ? "Kembali ke laporan" : "Buat slide"}
            </Link>
            <Button
              kind="primary"
              className="min-h-11 px-4 text-base max-sm:px-3.5"
              disabled={busy}
              onClick={() => download(onSlides ? "pptx" : "docx")}
            >
              {busy ? "Membuat…" : onSlides ? "Unduh PowerPoint" : "Unduh Word"}
            </Button>
          </div>
        </header>

        {error && (
          <div role="alert" className="flex items-center gap-3 bg-pen px-5 py-1.5 text-white">
            <p className="grow">{error}</p>
            <button
              type="button"
              className="min-h-11 px-2 font-semibold focus-visible:outline-white"
              onClick={() => setError("")}
            >
              Tutup
            </button>
          </div>
        )}

        {children}

        {word && (
          <WordDialog
            file={word.file}
            hasDraft={hasContent(draft)}
            onClose={() => setWord(null)}
            onOpen={(next, notes) => {
              editor.openDraft(
                next,
                notes.length
                  ? "Laporan dibuka. Yang perlu dilengkapi ada di daftar Yang kurang."
                  : "Laporan dibuka. Klik bagian mana pun untuk mengedit.",
              );
              go({ panel: "periksa" });
            }}
          />
        )}

        {shown && (
          <div
            role="status"
            className="fixed bottom-20 left-1/2 z-40 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-xl bg-ink py-1.5 pr-1.5 pl-4 text-sm text-white shadow-pop xl:bottom-6 [&_:focus-visible]:outline-white"
          >
            <p className="py-2">{shown.message}</p>
            {shown.undo && (
              <button
                type="button"
                className="min-h-11 rounded-lg px-3 font-semibold underline underline-offset-4 hover:bg-white/10"
                onClick={shown.undo}
              >
                Urungkan
              </button>
            )}
            <button
              type="button"
              aria-label="Tutup pemberitahuan"
              className="size-11 shrink-0 rounded-lg text-lg hover:bg-white/10"
              onClick={() => {
                editor.dismissNotice();
                setMessage("");
              }}
            >
              ×
            </button>
          </div>
        )}
      </div>
    </WorkspaceContext.Provider>
  );
}

/** Tab di bawah layar untuk ponsel, tempat dua panel tidak muat berdampingan. */
export function ViewTabs<View extends string>({
  views,
  view,
  onChange,
}: {
  views: [View, string][];
  view: View;
  onChange: (view: View) => void;
}) {
  return (
    <nav aria-label="Tampilan" className="flex border-t border-desk-deep bg-paper lg:hidden">
      {views.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={view === id}
          className="min-h-13 flex-1 text-sm font-semibold text-soft aria-pressed:bg-tint aria-pressed:text-cover"
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}

export function OfflineNotice({ failed, retry }: { failed: boolean; retry: () => void }) {
  if (!failed) return null;
  return (
    <div role="status" className="flex items-center gap-3 bg-paper px-5 py-1 text-sm">
      <p className="grow">
        Server belum merespons, jadi sampul dan nomor belum diperbarui. Tulisanmu tetap tersimpan.
      </p>
      <Button kind="quiet" onClick={retry}>
        Coba lagi
      </Button>
    </div>
  );
}
