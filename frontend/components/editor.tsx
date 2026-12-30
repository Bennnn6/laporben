"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { findIssues, type Issue, type Step } from "@/lib/checks";
import { hasWriting, isFilled, newChapter } from "@/lib/draft";
import { chapterHeading } from "@/lib/headings";
import { MAX_CHAPTERS } from "@/lib/import";
import { sentenceSpans } from "@/lib/text";
import { usePreview } from "@/lib/use-draft";
import { ChaptersForm } from "./form/chapters-form";
import { ImportButton } from "./form/import-dialog";
import { EditorProvider, findBlock } from "./form/context";
import { FormatForm } from "./form/format-form";
import { IdentityForm } from "./form/identity-form";
import { ReferencesForm } from "./form/references-form";
import { ReportPreview } from "./preview/report-preview";
import { Button } from "./ui/controls";
import { OfflineNotice, useWorkspace, ViewTabs } from "./workspace";

const STEPS: { id: Step; label: string; short: string }[] = [
  { id: "identitas", label: "Identitas", short: "Identitas" },
  { id: "format", label: "Format", short: "Format" },
  { id: "isi", label: "Isi bab", short: "Isi" },
  { id: "pustaka", label: "Pustaka", short: "Pustaka" },
  { id: "unduh", label: "Periksa dan unduh", short: "Unduh" },
];

type View = "form" | "laporan";

/** Gulir hanya di dalam panel pratinjau, bukan seluruh halaman. */
function scrollWithin(container: HTMLElement | null, selector: string, room: number) {
  const target = container?.querySelector<HTMLElement>(selector);
  if (!container || !target) return;
  const offset = target.getBoundingClientRect().top - container.getBoundingClientRect().top;
  if (offset > 10 && offset < container.clientHeight - 80) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  container.scrollTo({
    top: container.scrollTop + offset - room,
    behavior: calm ? "auto" : "smooth",
  });
}

function IssueList({ issues, onOpen }: { issues: Issue[]; onOpen: (issue: Issue) => void }) {
  if (!issues.length) {
    return <p className="font-medium">Semua bagian sudah terisi. Laporan siap diunduh.</p>;
  }
  const groups = [
    { title: "Wajib diisi sebelum mengunduh", items: issues.filter((issue) => issue.blocking) },
    { title: "Sebaiknya diperiksa", items: issues.filter((issue) => !issue.blocking) },
  ];
  return groups
    .filter((group) => group.items.length)
    .map((group) => (
      <div key={group.title}>
        <h2 className="mb-2 font-semibold">{group.title}</h2>
        <ul className="divide-y divide-desk-deep border-y border-desk-deep">
          {group.items.map((issue, index) => (
            <li key={index} className="flex items-center justify-between gap-3 py-1.5">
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

/** Jalan tercepat untuk yang sudah punya bahan. Hilang begitu judul atau isi ditulis. */
function StartPanel({
  onWord,
  onImported,
}: {
  onWord: () => void;
  onImported: (chapterId: string) => void;
}) {
  return (
    <section aria-labelledby="mulai" className="mb-8 rounded-lg bg-tint px-4 py-5 sm:px-5">
      <h2 id="mulai" className="text-lg font-bold">
        Sudah punya laporannya?
      </h2>
      <p className="mt-1 text-soft">
        Buka filenya, lalu edit di sini. Formatnya dirapikan otomatis.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button kind="primary" onClick={onWord}>
          Buka file Word
        </Button>
        <ImportButton label="Tempel teks" onDone={onImported} />
      </div>
      <p className="mt-4 text-sm text-soft">Mulai dari nol? Lanjutkan isian di bawah.</p>
    </section>
  );
}

export function ReportEditor() {
  const workspace = useWorkspace();
  const { draft, active, setActive, update, updateWithUndo, step, chapterId, setChapterId } =
    workspace;
  const { open, opened, target, clearTarget, busy, download } = workspace;
  const { preview, failed, retry } = usePreview(draft, false);
  const [view, setView] = useState<View>("form");
  const reportPane = useRef<HTMLDivElement>(null);
  const formPane = useRef<HTMLDivElement>(null);

  useEffect(() => scrollWithin(reportPane.current, "[data-active]", 220), [active, view, preview]);

  // Pratinjau mengikuti bab yang dibuka, kecuali sedang menuju kalimat tertentu.
  useEffect(() => {
    if (step === "isi" && chapterId) {
      scrollWithin(reportPane.current, `[data-chapter="${CSS.escape(chapterId)}"]`, 24);
    }
  }, [step, chapterId]);

  // Setelah langkah berganti, fokuskan isian yang dituju. Tanpa tujuan, mulai dari atas.
  useEffect(() => {
    const pane = formPane.current;
    if (!pane) return;
    const element = target && document.getElementById(target.id);
    if (!element) {
      pane.scrollTo({ top: 0 });
      return;
    }
    // Isian di dalam subbab atau pustaka yang terlipat dibuka dulu.
    for (
      let fold = element.closest("details");
      fold;
      fold = fold.parentElement?.closest("details") ?? null
    )
      fold.open = true;
    const offset = element.getBoundingClientRect().top - pane.getBoundingClientRect().top;
    pane.scrollTop += offset - pane.clientHeight / 3;
    element.focus({ preventScroll: true });
    clearTarget();
    if (target.sentence !== undefined && element instanceof HTMLTextAreaElement) {
      const block = findBlock(draft, target.id);
      const start =
        block?.type === "list"
          ? block.items.slice(0, target.sentence).join("\n").length + Math.min(target.sentence, 1)
          : (sentenceSpans(element.value)[target.sentence]?.start ?? 0);
      element.setSelectionRange(start, start);
      setActive({ blockId: target.id, sentence: target.sentence });
    }
    // Hanya saat sesuatu dibuka, bukan setiap kali draf berubah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  const show: typeof open = (next, target) => {
    setView("form");
    open(next, target);
  };

  const issues = findIssues(draft);
  const blocked = issues.some((issue) => issue.blocking);
  const stepIndex = STEPS.findIndex((item) => item.id === step);
  const nextStep = STEPS[stepIndex + 1];
  const position = Math.max(
    0,
    draft.chapters.findIndex((chapter) => chapter.id === chapterId),
  );
  const openChapter = draft.chapters[position]?.id;
  const nextChapter = draft.chapters[position + 1];

  function addChapter() {
    const added = newChapter("Bab Baru");
    update((next) => {
      next.chapters.push(added);
    });
    setChapterId(added.id);
    show("isi");
  }

  return (
    <EditorProvider value={{ draft, preview, active, setActive, update, updateWithUndo }}>
      <div className="flex min-h-0 grow">
        <div
          className={`flex w-full min-w-0 flex-col bg-paper lg:w-[44%] xl:w-[54%] xl:max-w-[50rem] xl:flex-row ${view === "form" ? "" : "max-lg:hidden"}`}
        >
          <div className="shrink-0 border-desk-deep bg-wash max-xl:border-b xl:w-56 xl:overflow-y-auto xl:border-r xl:px-3 xl:py-6">
            <nav aria-label="Langkah">
              <ol className="flex xl:flex-col xl:gap-0.5">
                {STEPS.map((item, index) => (
                  <li key={item.id} className="grow">
                    <button
                      type="button"
                      aria-current={item.id === step ? "step" : undefined}
                      className="flex min-h-12 w-full items-center gap-2.5 px-1 text-sm font-medium text-soft hover:text-ink aria-[current]:font-semibold aria-[current]:text-ink max-xl:justify-center max-xl:border-b-3 max-xl:border-transparent max-xl:aria-[current]:border-cover xl:min-h-10 xl:rounded-md xl:px-3 xl:text-left xl:aria-[current]:bg-cover xl:aria-[current]:text-white"
                      onClick={() => show(item.id)}
                    >
                      <span aria-hidden className="w-3 max-xl:hidden">
                        {index + 1}
                      </span>
                      <span className="xl:hidden">{item.short}</span>
                      <span className="max-xl:hidden">{item.label}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
            <nav
              aria-label="Daftar bab"
              className="mt-6 border-t border-desk-deep pt-5 max-xl:hidden"
            >
              <p className="px-3 pb-1.5 text-sm font-semibold">Bab</p>
              <ul className="space-y-0.5">
                {draft.chapters.map((chapter, index) => {
                  const current = step === "isi" && chapter.id === openChapter;
                  const [number] = chapterHeading(draft.format, index + 1, "");
                  const done = chapter.sections.filter((s) => s.blocks.some(isFilled)).length;
                  return (
                    <li key={chapter.id}>
                      <button
                        type="button"
                        aria-current={current ? "true" : undefined}
                        className="flex w-full gap-2 rounded-md px-3 py-2 text-left text-sm leading-snug text-soft hover:text-ink aria-[current]:bg-tint aria-[current]:font-semibold aria-[current]:text-cover"
                        onClick={() => {
                          setChapterId(chapter.id);
                          show("isi");
                        }}
                      >
                        <span className="w-6 shrink-0">{number.replace("BAB ", "")}</span>
                        <span className="min-w-0 grow wrap-break-word">
                          {chapter.title || "Tanpa judul"}
                        </span>
                        <span className="shrink-0 font-normal text-soft">
                          <span className="sr-only">subbab terisi </span>
                          {done}/{chapter.sections.length}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <Button
                kind="quiet"
                className="mt-1"
                disabled={draft.chapters.length >= MAX_CHAPTERS}
                onClick={addChapter}
              >
                Tambah bab
              </Button>
            </nav>
          </div>

          <main
            ref={formPane}
            data-testid="panel-form"
            className="relative min-w-0 grow overflow-y-auto px-4 pt-7 pb-20 sm:px-8"
          >
            <h1 className="mb-6 text-[1.7rem] leading-tight font-bold tracking-tight">
              {STEPS[stepIndex].label}
            </h1>
            {step === "identitas" && !draft.identity.title.trim() && !hasWriting(draft) && (
              <StartPanel
                onWord={workspace.openWord}
                onImported={(id) => {
                  setChapterId(id);
                  show("isi");
                }}
              />
            )}
            {step === "identitas" && <IdentityForm />}
            {step === "format" && <FormatForm />}
            {step === "isi" && <ChaptersForm selected={chapterId} onSelect={setChapterId} />}
            {step === "pustaka" && <ReferencesForm />}
            {step === "unduh" && (
              <div className="space-y-8">
                <IssueList
                  issues={issues}
                  onOpen={(issue) =>
                    show(issue.step, issue.target ? { id: issue.target } : undefined)
                  }
                />
                <div className="space-y-3">
                  <Button
                    kind="primary"
                    className="min-h-12 w-full text-base"
                    disabled={blocked || busy !== null}
                    onClick={() => download("docx")}
                  >
                    {busy === "docx" ? "Membuat laporan…" : "Unduh laporan Word (.docx)"}
                  </Button>
                  <p className="text-sm text-soft">
                    Saat pertama dibuka, Word bertanya apakah field perlu diperbarui. Pilih Yes
                    supaya nomor halaman di daftar isi terisi. Kalau pertanyaannya tidak muncul,
                    klik daftar isi lalu tekan F9.
                  </p>
                </div>
                <p className="border-t border-desk-deep pt-6">
                  Perlu presentasi juga?{" "}
                  <Link
                    href="/editor/slide"
                    className="font-semibold text-cover underline underline-offset-4"
                  >
                    Buat slide dari laporan ini
                  </Link>
                </p>
                <Button kind="danger" className="-ml-3.5" onClick={workspace.reset}>
                  Kosongkan draf
                </Button>
              </div>
            )}
            {step === "isi" && nextChapter ? (
              <Button
                kind="primary"
                className="mt-10"
                onClick={() => {
                  setChapterId(nextChapter.id);
                  show("isi");
                }}
              >
                Lanjut ke bab berikutnya: {nextChapter.title || "Tanpa judul"}
              </Button>
            ) : (
              nextStep && (
                <Button kind="primary" className="mt-10" onClick={() => show(nextStep.id)}>
                  Lanjut ke {nextStep.label.toLowerCase()}
                </Button>
              )
            )}
            <p className="mt-8 text-sm text-soft">
              {workspace.saved
                ? "Draf tersimpan otomatis di browser ini."
                : "Draf tidak bisa disimpan di browser ini. Unduh file sebelum menutup halaman."}
            </p>
          </main>
        </div>

        <aside
          aria-label="Pratinjau"
          className={`min-w-0 grow flex-col ${view === "form" ? "hidden lg:flex" : "flex"}`}
        >
          <OfflineNotice failed={failed} retry={retry} />
          <div
            ref={reportPane}
            role="region"
            aria-label="Pratinjau laporan"
            tabIndex={0}
            className="relative min-h-0 grow overflow-y-auto px-4 py-6 sm:px-8"
          >
            <h2 className="sr-only">Laporan</h2>
            <div className="mx-auto max-w-[48rem]">
              <ReportPreview
                draft={draft}
                preview={preview}
                active={active}
                showMargins={step === "format"}
                onPick={(blockId, sentence) => show("isi", { id: blockId, sentence })}
              />
            </div>
          </div>
        </aside>
      </div>
      <ViewTabs<View>
        views={[
          ["form", "Isi draf"],
          ["laporan", "Laporan"],
        ]}
        view={view}
        onChange={setView}
      />
    </EditorProvider>
  );
}
