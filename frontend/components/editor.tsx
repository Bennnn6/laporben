"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { downloadFile, ExportError, type FileKind } from "@/lib/api";
import { findIssues, type Issue, type Step } from "@/lib/checks";
import { sentenceSpans } from "@/lib/text";
import { SAMPLES, useDraft, usePreview, type SampleName } from "@/lib/use-draft";
import type { Active, Draft } from "@/lib/types";
import { ChaptersForm } from "./form/chapters-form";
import { DesignForm } from "./form/design-form";
import { EditorProvider, findBlock } from "./form/context";
import { FormatForm } from "./form/format-form";
import { IdentityForm } from "./form/identity-form";
import { ReferencesForm } from "./form/references-form";
import { ReportPreview } from "./preview/report-preview";
import { SlidePreview } from "./preview/slide-preview";
import { Button } from "./ui/controls";

const STEPS: { id: Step; label: string; short: string }[] = [
  { id: "identitas", label: "Identitas", short: "Identitas" },
  { id: "format", label: "Format", short: "Format" },
  { id: "isi", label: "Isi bab", short: "Isi" },
  { id: "pustaka", label: "Pustaka", short: "Pustaka" },
  { id: "desain", label: "Desain slide", short: "Desain" },
  { id: "unduh", label: "Unduh", short: "Unduh" },
];

type View = "form" | "laporan" | "slide";
const VIEWS: [View, string][] = [
  ["form", "Isi draf"],
  ["laporan", "Laporan"],
  ["slide", "Slide"],
];

/** Gulir hanya di dalam panel pratinjau, bukan seluruh halaman. */
function scrollToActive(container: HTMLElement | null) {
  const target = container?.querySelector<HTMLElement>("[data-active]");
  if (!container || !target) return;
  const offset = target.getBoundingClientRect().top - container.getBoundingClientRect().top;
  const inView = offset > 40 && offset < container.clientHeight - 80;
  if (inView) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  container.scrollTo({
    top: container.scrollTop + offset - container.clientHeight / 3,
    behavior: calm ? "auto" : "smooth",
  });
}

function chapterOf(draft: Draft, target: string): string | undefined {
  return draft.chapters.find(
    (chapter) =>
      chapter.id === target ||
      chapter.sections.some((s) => s.id === target || s.blocks.some((b) => b.id === target)),
  )?.id;
}

function IssueList({ issues, onOpen }: { issues: Issue[]; onOpen: (issue: Issue) => void }) {
  if (!issues.length) {
    return <p className="font-medium">Semua bagian sudah terisi. Draf siap diunduh.</p>;
  }
  const groups = [
    { title: "Wajib diisi sebelum mengunduh", items: issues.filter((issue) => issue.blocking) },
    { title: "Sebaiknya diperiksa", items: issues.filter((issue) => !issue.blocking) },
  ];
  return groups
    .filter((group) => group.items.length)
    .map((group) => (
      <div key={group.title}>
        <h3 className="mb-2 font-semibold">{group.title}</h3>
        <ul className="divide-y divide-desk-deep rounded-md border border-desk-deep bg-paper">
          {group.items.map((issue, index) => (
            <li key={index} className="flex items-center justify-between gap-3 px-3 py-1.5">
              <span>{issue.message}</span>
              <Button kind="quiet" onClick={() => onOpen(issue)}>
                Perbaiki
              </Button>
            </li>
          ))}
        </ul>
      </div>
    ));
}

function SampleMenu({ onPick }: { onPick: (name: SampleName) => void }) {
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
      <summary className="flex min-h-10 list-none items-center rounded-md border border-white/40 px-3.5 py-2 text-sm font-semibold whitespace-nowrap hover:bg-white/10 max-sm:px-2.5 [&::-webkit-details-marker]:hidden">
        Isi contoh data
      </summary>
      <div className="absolute top-full right-0 z-20 mt-1.5 w-max max-sm:fixed max-sm:top-15 max-sm:right-4 max-sm:mt-0 rounded-lg bg-paper p-1.5 text-ink shadow-sheet">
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

export function Editor() {
  const editor = useDraft();
  const { draft, update, updateWithUndo, notice } = editor;
  const { preview, failed, retry } = usePreview(draft);
  const [chosenStep, setStep] = useState<Step>("identitas");
  const [chosenView, setView] = useState<View>("form");
  const [chapterId, setChapterId] = useState("");
  const [active, setActive] = useState<Active>(null);
  const [busy, setBusy] = useState<FileKind | "both" | null>(null);
  const [error, setError] = useState("");
  const withSlides = draft?.slides.enabled ?? true;
  const steps = withSlides ? STEPS : STEPS.filter((item) => item.id !== "desain");
  const views = withSlides ? VIEWS : VIEWS.filter(([id]) => id !== "slide");
  // Langkah atau tampilan slide bisa hilang selagi terbuka, misalnya lewat Urungkan.
  const step = steps.some((item) => item.id === chosenStep) ? chosenStep : "identitas";
  const view = views.some(([id]) => id === chosenView) ? chosenView : "form";
  const reportPane = useRef<HTMLDivElement>(null);
  const slidePane = useRef<HTMLDivElement>(null);
  const formPane = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollToActive(reportPane.current);
    scrollToActive(slidePane.current);
  }, [active, view, preview]);

  if (!draft) {
    return <p className="grid min-h-dvh place-items-center text-soft">Membuka draf…</p>;
  }

  const issues = findIssues(draft);
  const blocked = issues.some((issue) => issue.blocking);

  function goTo(next: Step) {
    setStep(next);
    setView("form");
    formPane.current?.scrollTo({ top: 0 });
  }

  function open(target: string | undefined, nextStep: Step) {
    if (!draft) return;
    setStep(nextStep);
    setView("form");
    if (!target) return;
    const chapter = chapterOf(draft, target);
    if (chapter) setChapterId(chapter);
    // Tunggu langkah dan bab yang dituju selesai dirender.
    setTimeout(() => {
      const element = document.getElementById(target);
      const pane = formPane.current;
      if (element && pane) {
        const offset = element.getBoundingClientRect().top - pane.getBoundingClientRect().top;
        pane.scrollTop += offset - pane.clientHeight / 3;
      }
      element?.focus({ preventScroll: true });
    }, 60);
  }

  function pick(blockId: string, sentence: number) {
    open(blockId, "isi");
    setTimeout(() => {
      const field = document.getElementById(blockId);
      if (field instanceof HTMLTextAreaElement) {
        const block = draft && findBlock(draft, blockId);
        const start =
          block?.type === "list"
            ? block.items.slice(0, sentence).join("\n").length + Math.min(sentence, 1)
            : sentenceSpans(field.value)[sentence]?.start;
        field.setSelectionRange(start ?? 0, start ?? 0);
      }
      setActive({ blockId, sentence });
    }, 90);
  }

  async function download(kind: FileKind | "both") {
    if (!draft) return;
    if (blocked) {
      goTo("unduh");
      return;
    }
    setBusy(kind);
    setError("");
    const kinds: FileKind[] = kind === "both" ? ["docx", "pptx"] : [kind];
    const results = await Promise.allSettled(kinds.map((item) => downloadFile(draft, item)));
    const failure = results.find((result) => result.status === "rejected");
    if (failure) {
      const { reason } = failure;
      setError(reason instanceof ExportError ? `${reason.message}.` : "File gagal dibuat.");
    }
    setBusy(null);
  }

  const showForm = view === "form" ? "" : "max-lg:hidden";
  const stepIndex = steps.findIndex((item) => item.id === step);
  const nextStep = steps[stepIndex + 1];

  return (
    <EditorProvider value={{ draft, preview, active, setActive, update, updateWithUndo }}>
      <div className="flex h-dvh flex-col overflow-hidden">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-cover px-4 py-2.5 text-white [&_:focus-visible]:outline-marker">
          <Link href="/" className="font-bold tracking-tight sm:text-lg">
            LaporBen
          </Link>
          <p className="min-w-0 grow basis-0 truncate text-sm text-white/85 max-sm:hidden">
            {draft.identity.title || "Draf tanpa judul"}
          </p>
          <div className="ml-auto flex gap-2">
            <SampleMenu onPick={editor.fillSample} />
            <Button
              kind="marker"
              className="max-sm:px-2.5"
              disabled={busy !== null}
              onClick={() => download(withSlides ? "both" : "docx")}
            >
              {busy === "both" ? "Membuat file…" : withSlides ? "Unduh keduanya" : "Unduh laporan"}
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

        <div className="flex min-h-0 grow">
          <main
            className={`flex w-full min-w-0 flex-col bg-[#f7f9fc] lg:w-[42%] lg:max-w-2xl ${showForm}`}
          >
            <nav aria-label="Langkah" className="border-b border-desk-deep bg-paper">
              <ol className="flex">
                {steps.map((item, index) => (
                  <li key={item.id} className="grow">
                    <button
                      type="button"
                      aria-current={item.id === step ? "step" : undefined}
                      className="flex min-h-12 w-full items-center justify-center gap-1.5 border-b-3 border-transparent px-1 text-sm font-medium text-soft hover:text-ink aria-[current]:border-cover aria-[current]:font-semibold aria-[current]:text-ink"
                      onClick={() => goTo(item.id)}
                    >
                      <span className="max-sm:hidden">{index + 1}</span>
                      <span className="sm:hidden">{item.short}</span>
                      <span className="max-sm:hidden">{item.label}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
            <div
              ref={formPane}
              data-testid="panel-form"
              className="relative grow overflow-y-auto px-4 pt-6 pb-16 sm:px-7"
            >
              <h1 className="mb-5 text-2xl font-bold tracking-tight">{steps[stepIndex].label}</h1>
              {step === "identitas" && <IdentityForm />}
              {step === "format" && <FormatForm />}
              {step === "isi" && <ChaptersForm selected={chapterId} onSelect={setChapterId} />}
              {step === "pustaka" && <ReferencesForm />}
              {step === "desain" && <DesignForm />}
              {step === "unduh" && (
                <div className="space-y-7">
                  <IssueList issues={issues} onOpen={(issue) => open(issue.target, issue.step)} />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Button
                      kind="primary"
                      disabled={blocked || busy !== null}
                      onClick={() => download("docx")}
                    >
                      {busy === "docx" ? "Membuat laporan…" : "Unduh laporan Word (.docx)"}
                    </Button>
                    {withSlides ? (
                      <Button
                        kind="primary"
                        disabled={blocked || busy !== null}
                        onClick={() => download("pptx")}
                      >
                        {busy === "pptx" ? "Membuat slide…" : "Unduh slide PowerPoint (.pptx)"}
                      </Button>
                    ) : (
                      <Button
                        onClick={() =>
                          update((next) => {
                            next.slides.enabled = true;
                          })
                        }
                      >
                        Buat slide juga
                      </Button>
                    )}
                  </div>
                  <p className="text-soft">
                    Saat laporan pertama kali dibuka, Word bertanya apakah field perlu diperbarui.
                    Pilih Yes supaya nomor halaman di daftar isi terisi. Kalau pertanyaannya tidak
                    muncul, klik daftar isi lalu tekan F9.
                  </p>
                  <Button kind="danger" onClick={editor.reset}>
                    Kosongkan draf
                  </Button>
                </div>
              )}
              {nextStep && (
                <Button kind="primary" className="mt-10" onClick={() => goTo(nextStep.id)}>
                  Lanjut ke {nextStep.label.toLowerCase()}
                </Button>
              )}
              <p className="mt-8 text-sm text-soft">
                {editor.saved
                  ? "Draf tersimpan otomatis di browser ini."
                  : "Draf tidak bisa disimpan di browser ini. Unduh file sebelum menutup halaman."}
              </p>
            </div>
          </main>

          <aside
            aria-label="Pratinjau"
            className={`min-w-0 grow flex-col ${view === "form" ? "hidden lg:flex" : "flex"}`}
          >
            {failed && (
              <div role="status" className="flex items-center gap-3 bg-paper px-5 py-2 text-sm">
                <p className="grow">
                  Server tidak merespons, jadi {withSlides && "slide dan "}penomoran belum diperbarui.
                </p>
                <Button kind="quiet" onClick={retry}>
                  Coba lagi
                </Button>
              </div>
            )}
            <div className="flex min-h-0 grow">
              <div
                ref={reportPane}
                role="region"
                aria-label="Pratinjau laporan"
                tabIndex={0}
                className={`relative min-w-0 overflow-y-auto px-4 py-5 sm:px-6 ${withSlides ? "basis-[56%]" : "basis-full"} ${view === "slide" ? "max-lg:hidden" : "max-lg:basis-full"}`}
              >
                <h2 className="mb-2 font-semibold">Laporan</h2>
                <ReportPreview
                  draft={draft}
                  preview={preview}
                  active={active}
                  showMargins={step === "format"}
                  onPick={pick}
                />
              </div>
              {withSlides && (
                <div
                  ref={slidePane}
                  role="region"
                  aria-label="Pratinjau slide"
                  tabIndex={0}
                  className={`relative min-w-0 basis-[44%] overflow-y-auto px-4 py-5 sm:px-6 lg:pl-0 ${view === "slide" ? "max-lg:basis-full" : "max-lg:hidden"}`}
                >
                  <h2 className="mb-2 font-semibold">Slide</h2>
                  <SlidePreview draft={draft} preview={preview} active={active} onPick={pick} />
                </div>
              )}
            </div>
          </aside>
        </div>

        <nav aria-label="Tampilan" className="flex border-t border-desk-deep bg-paper lg:hidden">
          {views.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              className="min-h-13 flex-1 text-sm font-semibold text-soft aria-pressed:bg-tint aria-pressed:text-cover"
              onClick={() => setView(id)}
            >
              {label}
            </button>
          ))}
        </nav>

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
    </EditorProvider>
  );
}
