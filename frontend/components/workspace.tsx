"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { downloadFile, ExportError, type FileKind } from "@/lib/api";
import { findIssues, type Step } from "@/lib/checks";
import { SAMPLES, useDraft, type SampleName, type Update } from "@/lib/use-draft";
import type { Active, Draft } from "@/lib/types";
import { hasContent } from "@/lib/draft";
import { Button } from "./ui/controls";
import { WordDialog } from "./word-dialog";

type Target = { id: string; sentence?: number };

type WorkspaceValue = {
  draft: Draft;
  saved: boolean;
  update: Update;
  updateWithUndo: (message: string, recipe: (draft: Draft) => void) => void;
  reset: () => void;
  active: Active;
  setActive: (active: Active) => void;
  step: Step;
  chapterId: string;
  setChapterId: (id: string) => void;
  /** Buka langkah di editor laporan, dari halaman mana pun. */
  open: (step: Step, target?: Target) => void;
  /** Isian yang harus difokuskan begitu langkahnya tampil. */
  target: Target | null;
  clearTarget: () => void;
  /** Naik setiap `open` dipanggil. */
  opened: number;
  busy: FileKind | null;
  download: (kind: FileKind) => void;
  /** Tampilkan jendela untuk membuka file Word. */
  openWord: () => void;
};

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

export function useWorkspace(): WorkspaceValue {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace harus dipakai di dalam Workspace");
  return value;
}

function chapterOf(draft: Draft, target: string): string | undefined {
  return draft.chapters.find(
    (chapter) =>
      chapter.id === target ||
      chapter.sections.some((s) => s.id === target || s.blocks.some((b) => b.id === target)),
  )?.id;
}

function OpenMenu({ onWord, onPick }: { onWord: () => void; onPick: (name: SampleName) => void }) {
  const menu = useRef<HTMLDetailsElement>(null);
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
      <summary className="flex min-h-10 list-none items-center rounded-md px-3 text-sm font-semibold whitespace-nowrap hover:bg-white/12 max-sm:px-2 [&::-webkit-details-marker]:hidden">
        Buka
      </summary>
      <div className="absolute top-full right-0 z-20 mt-1.5 w-max rounded-lg bg-paper p-1.5 text-ink shadow-sheet max-sm:fixed max-sm:top-26 max-sm:right-4 max-sm:mt-0">
        <button
          type="button"
          className="block min-h-11 w-full rounded-md px-3 text-left font-semibold hover:bg-tint"
          onClick={() => {
            if (menu.current) menu.current.open = false;
            onWord();
          }}
        >
          File Word (.docx)
        </button>
        <p className="mt-1 border-t border-desk-deep px-3 pt-2.5 pb-1 text-sm text-soft">
          Contoh jadi
        </p>
        {Object.entries(SAMPLES).map(([name, { label }]) => (
          <button
            key={name}
            type="button"
            className="block min-h-11 w-full rounded-md px-3 text-left font-medium hover:bg-tint"
            onClick={() => {
              if (menu.current) menu.current.open = false;
              onPick(name as SampleName);
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </details>
  );
}

const PAGES = [
  { href: "/editor", label: "Laporan" },
  { href: "/editor/slide", label: "Slide" },
];

export function Workspace({ children }: { children: React.ReactNode }) {
  const editor = useDraft();
  const { draft, saved, notice, update, updateWithUndo, reset } = editor;
  const pathname = usePathname();
  const router = useRouter();
  const [active, setActive] = useState<Active>(null);
  const [step, setStep] = useState<Step>("identitas");
  const [chapterId, setChapterId] = useState("");
  const [opened, setOpened] = useState(0);
  const [busy, setBusy] = useState<FileKind | null>(null);
  const [error, setError] = useState("");
  const [target, setTarget] = useState<Target | null>(null);
  const [word, setWord] = useState<{ file: File | null } | null>(null);
  const onSlides = pathname === "/editor/slide";

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("buka") !== "word") return;
    window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- alamatnya baru terbaca di browser
    setWord({ file: null });
  }, []);

  const value = useMemo<WorkspaceValue | null>(() => {
    if (!draft) return null;

    function open(next: Step, wanted?: Target) {
      setTarget(wanted ?? null);
      setStep(next);
      const chapter = wanted && draft && chapterOf(draft, wanted.id);
      if (chapter) setChapterId(chapter);
      setOpened((count) => count + 1);
      if (onSlides) router.push("/editor");
    }

    async function download(kind: FileKind) {
      if (!draft) return;
      if (findIssues(draft).some((issue) => issue.blocking)) {
        open("unduh");
        return;
      }
      setBusy(kind);
      setError("");
      try {
        await downloadFile(draft, kind);
      } catch (reason) {
        setError(reason instanceof ExportError ? `${reason.message}.` : "File gagal dibuat.");
      }
      setBusy(null);
    }

    return {
      draft,
      saved,
      update,
      updateWithUndo,
      reset,
      active,
      setActive,
      step,
      chapterId,
      setChapterId,
      open,
      target,
      clearTarget: () => setTarget(null),
      opened,
      busy,
      download,
      openWord: () => setWord({ file: null }),
    };
  }, [
    draft,
    saved,
    update,
    updateWithUndo,
    reset,
    active,
    step,
    chapterId,
    target,
    opened,
    busy,
    onSlides,
    router,
  ]);

  if (!value) {
    return <p className="grid min-h-dvh place-items-center text-soft">Membuka draf…</p>;
  }

  const kind: FileKind = onSlides ? "pptx" : "docx";

  return (
    <WorkspaceContext.Provider value={value}>
      <div
        className="flex h-dvh flex-col overflow-hidden"
        // File Word boleh dijatuhkan di mana saja, bukan hanya di jendelanya.
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes("Files")) event.preventDefault();
        }}
        onDrop={(event) => {
          if (event.defaultPrevented) return;
          event.preventDefault();
          const [file] = event.dataTransfer.files;
          if (file && /\.docx?$/i.test(file.name)) setWord({ file });
        }}
      >
        <header className="flex shrink-0 flex-wrap items-center gap-x-5 bg-cover px-4 text-white sm:h-16 [&_:focus-visible]:outline-marker">
          <Link href="/" className="text-lg font-bold tracking-tight max-sm:py-4">
            LaporBen
          </Link>
          <nav
            aria-label="Halaman"
            className="flex self-stretch max-sm:order-last max-sm:-mx-4 max-sm:w-screen max-sm:border-t max-sm:border-white/20"
          >
            {PAGES.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className="flex min-h-11 items-center justify-center border-b-3 border-transparent px-4 pt-0.5 font-semibold text-white/80 hover:text-white aria-[current]:border-marker aria-[current]:text-white max-sm:flex-1"
              >
                {label}
              </Link>
            ))}
          </nav>
          <p className="min-w-0 grow basis-0 truncate text-sm text-white/80 max-md:hidden">
            {draft?.identity.title.replace(/\*/g, "") || "Draf tanpa judul"}
          </p>
          <div className="ml-auto flex items-center gap-2">
            <OpenMenu onWord={value.openWord} onPick={editor.fillSample} />
            <Button kind="marker" disabled={busy !== null} onClick={() => value.download(kind)}>
              {busy ? "Membuat file…" : onSlides ? "Unduh PowerPoint" : "Unduh Word"}
            </Button>
          </div>
        </header>

        {error && (
          <div role="alert" className="flex items-center gap-3 bg-pen px-4 py-2 text-white">
            <p className="grow">{error}</p>
            <button type="button" className="min-h-9 font-semibold" onClick={() => setError("")}>
              Tutup
            </button>
          </div>
        )}

        {children}

        {word && (
          <WordDialog
            file={word.file}
            hasDraft={hasContent(value.draft)}
            onClose={() => setWord(null)}
            onOpen={(next, notes) => {
              editor.openDraft(
                next,
                notes.length
                  ? "Laporan dibuka. Yang perlu dilengkapi ada di Periksa dan unduh."
                  : "Laporan dibuka. Silakan diedit.",
              );
              setChapterId(next.chapters[0].id);
              value.open(notes.length && !next.identity.title ? "identitas" : "isi");
            }}
          />
        )}

        {notice && (
          <div
            role="status"
            className="fixed bottom-18 left-1/2 z-10 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-lg bg-ink py-1.5 pr-1.5 pl-4 text-sm text-white shadow-sheet lg:bottom-6 [&_:focus-visible]:outline-marker"
          >
            <p>{notice.message}</p>
            {notice.undo && (
              <button
                type="button"
                className="min-h-10 rounded-md px-3 font-semibold text-marker hover:bg-white/10"
                onClick={notice.undo}
              >
                Urungkan
              </button>
            )}
            <button
              type="button"
              aria-label="Tutup pemberitahuan"
              className="size-10 rounded-md hover:bg-white/10"
              onClick={editor.dismissNotice}
            >
              ×
            </button>
          </div>
        )}
      </div>
    </WorkspaceContext.Provider>
  );
}

/** Dua tab di bawah layar untuk HP, tempat form dan pratinjau tidak muat berdampingan. */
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
    <div role="status" className="flex items-center gap-3 bg-paper px-5 py-2 text-sm">
      <p className="grow">Server tidak merespons, jadi pratinjau belum diperbarui.</p>
      <Button kind="quiet" onClick={retry}>
        Coba lagi
      </Button>
    </div>
  );
}
