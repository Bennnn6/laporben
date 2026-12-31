"use client";

import { Check, ChevronDown, CircleHelp, Download, FileText, LoaderCircle, Presentation } from "lucide-react";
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
import { findIssues, type StepId } from "@/lib/checks";
import { hasContent } from "@/lib/draft";
import { toBackup } from "@/lib/library";
import type { Feature } from "@/lib/features";
import { isReportFile, takeFile, takeQuery } from "@/lib/pending";
import type { Draft } from "@/lib/types";
import { useDraft, type Update } from "@/lib/use-draft";
import { GuideDialog, Spotlight } from "./guide";
import { Button } from "./ui/controls";
import { Toast } from "./ui/toast";
import { WordDialog } from "./word-dialog";

export type PanelName = "data" | "isi" | "periksa" | "pustaka" | "gambar" | "format" | "unduh";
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
  /** Petunjuk singkat, bukan kesalahan. */
  hint: (message: string) => void;
  download: (kind: FileKind) => void;
  /** Jenis file yang sedang dibuat server. */
  making: FileKind | null;
};

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

export function useWorkspace(): WorkspaceValue {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace harus dipakai di dalam Workspace");
  return value;
}

const ITEM =
  "flex min-h-11 w-full items-center rounded-lg px-3 text-left font-medium whitespace-nowrap hover:bg-well";

function Menu({
  onWord,
  onPaste,
  onBackup,
  onGuide,
}: {
  onWord: () => void;
  onPaste: () => void;
  onBackup: () => void;
  onGuide: () => void;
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
      <summary data-fitur="file" className="flex min-h-11 list-none items-center gap-1.5 rounded-lg px-3 text-sm font-semibold whitespace-nowrap hover:bg-well max-sm:px-2 [&::-webkit-details-marker]:hidden">
        File
        <ChevronDown aria-hidden className="size-4 text-soft" />
      </summary>
      <div className="absolute top-full right-0 z-30 mt-1.5 w-max rounded-lg bg-paper p-1.5 text-sm text-ink shadow-pop">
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
          Simpan draf untuk cadangan atau teman
        </button>
        <button type="button" className={`${ITEM} sm:hidden`} onClick={act(onGuide)}>
          Panduan fitur
        </button>
      </div>
    </details>
  );
}

const VIEWS = [
  { href: "/editor", label: "Laporan", icon: FileText },
  { href: "/editor/slide", label: "Slide", icon: Presentation },
];

/** Dua hasil dari draf yang sama. */
function ViewSwitch({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Hasil" className="flex rounded-lg bg-well p-1">
      {VIEWS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          data-fitur={href === "/editor/slide" ? "slide" : undefined}
          aria-current={pathname === href ? "page" : undefined}
          className="flex min-h-9 items-center gap-2 rounded-md px-3 text-sm font-medium text-soft hover:text-ink aria-[current]:bg-paper aria-[current]:font-semibold aria-[current]:text-ink aria-[current]:shadow-sheet max-sm:px-2.5"
        >
          <Icon aria-hidden className="size-4 max-sm:hidden" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

const PANEL_OF: Record<StepId, PanelName> = {
  identitas: "data",
  isi: "periksa",
  gambar: "gambar",
  unduh: "format",
};

const FILES: Record<FileKind, string> = { docx: "file Word", pptx: "file PowerPoint" };

const isKept = async () => (await navigator.storage?.persisted?.().catch(() => false)) ?? false;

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
  const [making, setMaking] = useState<FileKind | null>(null);
  /** Pembuatan file yang terasa lama diberi penjelasan tambahan. */
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState<{
    title: string;
    kind?: "info";
    detail?: string;
    action?: { label: string; run: () => void };
  } | null>(null);
  const [reminded, setReminded] = useState(false);
  const [target, setTarget] = useState<Target | null>(null);
  const [word, setWord] = useState<{ file: File | null } | null>(null);
  const [pasting, setPasting] = useState(false);
  const [guiding, setGuiding] = useState(false);
  const [shown, setShown] = useState<Feature | null>(null);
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
    const timer = setTimeout(() => setMessage(null), 10_000);
    return () => clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "s") {
        event.preventDefault();
        setMessage({ title: "Sudah tersimpan otomatis di browser ini." });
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
  const hint = useCallback((title: string) => setMessage({ title, kind: "info" }), []);
  const endSpotlight = useCallback(() => setShown(null), []);

  const backUp = useCallback(() => {
    if (!draft) return;
    const name =
      draft.identity.title
        .replaceAll("*", "")
        .trim()
        .replace(/[^\p{L}\d]+/gu, "-")
        .slice(0, 50) || "laporan";
    save(toBackup(draft), `${name}.laporben`);
    setMessage({
      title: "Draf disimpan",
      detail: "Buka lagi di LaporBen lewat Buka file Word, di sini atau di perangkat temanmu.",
    });
  }, [draft]);

  const download = useCallback(
    async (kind: FileKind) => {
      if (!draft) return;
      const blocking = findIssues(draft).find((issue) => issue.blocking);
      if (blocking) {
        if (blocking.place === "pustaka") go({ panel: "pustaka", reference: blocking.target });
        else go({ panel: "periksa", key: blocking.target });
        setError(`${blocking.message}. Isi dulu, lalu unduh lagi.`);
        return;
      }
      setMaking(kind);
      setSlow(false);
      setError("");
      setMessage(null);
      const timer = setTimeout(() => setSlow(true), 4000);
      try {
        await downloadFile(draft, kind);
        const detail =
          kind === "docx"
            ? "Kalau Word bertanya soal field, pilih Yes supaya daftar isi terisi."
            : "Catatan pembicara ada di tiap slide.";
        // Cukup sekali, dan hanya kalau browser tidak menjamin penyimpanannya.
        const remind = !reminded && !(await isKept());
        setReminded(true);
        setMessage({
          title: kind === "docx" ? "Laporan Word diunduh" : "Slide PowerPoint diunduh",
          detail: remind
            ? `${detail} Laporan ini hanya ada di browser ini, jadi simpan juga drafnya.`
            : detail,
          action: remind ? { label: "Simpan draf", run: backUp } : undefined,
        });
      } catch (reason) {
        setError(reason instanceof ExportError ? `${reason.message}.` : "File gagal dibuat.");
      }
      clearTimeout(timer);
      setMaking(null);
    },
    [draft, go, backUp, reminded],
  );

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
        hint,
        download,
        making,
      },
    [draft, saved, update, updateWithUndo, undo, redo, canUndo, canRedo, go, target, clearTarget, pasting, hint, download, making],
  );

  if (!value || !draft) {
    return <p className="grid min-h-dvh place-items-center text-soft">Membuka laporan…</p>;
  }

  const title = draft.identity.title.replaceAll("*", "").trim();
  const kind: FileKind = onSlides ? "pptx" : "docx";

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
        <header className="z-20 flex h-14 shrink-0 items-center gap-1 border-b border-line bg-paper px-3 sm:gap-3 sm:px-4">
          <Link href="/" className="rounded-md px-1 py-2 font-bold tracking-tight" aria-label="LaporBen">
            <span className="max-sm:hidden">LaporBen</span>
            <span aria-hidden className="sm:hidden">LB</span>
          </Link>
          <span aria-hidden className="h-5 w-px bg-line max-md:hidden" />
          <p className="min-w-0 truncate text-sm font-medium max-md:hidden">
            {title || "Laporan tanpa judul"}
          </p>
          <p className="flex shrink-0 items-center gap-1 text-xs text-soft max-lg:hidden">
            {saved && <Check aria-hidden className="size-3.5 text-cover" strokeWidth={2.5} />}
            {saved ? "Tersimpan di browser ini" : "Belum bisa disimpan di browser ini"}
          </p>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <ViewSwitch pathname={pathname} />
            <Button kind="quiet" className="px-3 max-sm:hidden" onClick={() => setGuiding(true)}>
              <CircleHelp aria-hidden className="size-4" />
              Panduan
            </Button>
            <Menu
              onGuide={() => setGuiding(true)}
              onWord={() => setWord({ file: null })}
              onPaste={() => {
                setPasting(true);
                if (onSlides) router.push("/editor");
              }}
              onBackup={backUp}
            />
            <Button
              kind="primary"
              data-fitur="unduh-file"
              aria-label={onSlides ? "Unduh PowerPoint" : "Unduh Word"}
              className="px-4 max-sm:px-3"
              disabled={making !== null}
              onClick={() => download(kind)}
            >
              {making ? (
                <LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" />
              ) : (
                <Download aria-hidden className="size-4" />
              )}
              <span>
                Unduh<span className="max-sm:hidden">{onSlides ? " PowerPoint" : " Word"}</span>
              </span>
            </Button>
          </div>
        </header>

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

        {guiding && (
          <GuideDialog
            onClose={() => setGuiding(false)}
            onShow={(feature) => {
              editor.dismissNotice();
              setMessage(null);
              // Alat menulis dan langkahnya hanya ada di halaman laporan.
              if (feature.step) go({ panel: PANEL_OF[feature.step] });
              else if (onSlides && !["slide", "file", "unduh-file"].includes(feature.spot)) go({});
              setShown(feature);
            }}
          />
        )}
        {shown && <Spotlight feature={shown} onDone={endSpotlight} />}

        <div className="pointer-events-none fixed inset-x-4 bottom-20 z-40 mx-auto flex max-w-md flex-col gap-2 xl:bottom-6">
          {error && <Toast kind="error" title={error} onClose={() => setError("")} />}
          {making && (
            <Toast
              kind="progress"
              title={`Membuat ${FILES[making]}…`}
              detail={
                slow
                  ? "Masih disusun di server. Laporan dengan banyak gambar butuh waktu lebih lama."
                  : "Halaman, nomor, dan daftar isi sedang disusun."
              }
            />
          )}
          {message && (
            <Toast
              kind={message.kind ?? "success"}
              title={message.title}
              detail={message.detail}
              action={message.action}
              onClose={() => setMessage(null)}
            />
          )}
          {notice && (
            <Toast
              kind="info"
              title={notice.message}
              action={
                notice.undo
                  ? { label: "Urungkan", run: notice.undo }
                  : notice.guide
                    ? { label: "Lihat panduan", run: () => setGuiding(true) }
                    : undefined
              }
              onClose={editor.dismissNotice}
            />
          )}
        </div>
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
    <nav aria-label="Tampilan" className="flex border-t border-line bg-paper lg:hidden">
      {views.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={view === id}
          className="min-h-13 flex-1 text-sm font-semibold text-soft aria-pressed:text-ink aria-pressed:shadow-[inset_0_2px_0_var(--color-cover)]"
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
