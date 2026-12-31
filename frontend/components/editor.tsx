"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Issue, StepId } from "@/lib/checks";
import { stepsOf } from "@/lib/steps";
import { useOpenTemplate } from "./start/template-dialog";
import { kindOf, usePages, usePreview } from "@/lib/use-draft";
import { EditorProvider } from "./form/context";
import { ImportDialog } from "./form/import-dialog";
import { Outline } from "./outline";
import { Checklist } from "./panel/checklist";
import { ExportPanel } from "./panel/export";
import { FiguresPanel } from "./panel/figures";
import { FormatPanel } from "./panel/format";
import { IdentityPanel } from "./panel/identity";
import { ReferencesPanel } from "./panel/references";
import { Paper, type PaperHandle } from "./paper/paper";
import { Toolbar } from "./paper/toolbar";
import { StepBar, StepList } from "./steps";
import { Button } from "./ui/controls";
import { OfflineNotice, useWorkspace, type PanelName } from "./workspace";

/** Panel yang termasuk tiap langkah. Yang pertama terbuka lebih dulu. */
const PANELS: Record<StepId, [PanelName, label: string][]> = {
  identitas: [["data", "Data"]],
  isi: [
    ["periksa", "Yang kurang"],
    ["pustaka", "Pustaka"],
  ],
  gambar: [["gambar", "Gambar"]],
  unduh: [
    ["unduh", "Unduh"],
    ["format", "Format"],
  ],
};

const TAB =
  "-mb-px min-h-10 border-b-2 border-transparent text-sm font-medium whitespace-nowrap text-soft hover:text-ink aria-selected:border-cover aria-selected:font-semibold aria-selected:text-ink max-xl:min-h-11";

const TITLES: Record<StepId, string> = {
  identitas: "Identitas dan kampus",
  isi: "Isi laporan",
  gambar: "Gambar dan lampiran",
  unduh: "Format dan unduh",
};

const stepOf = (panel: PanelName) =>
  panel === "isi"
    ? "isi"
    : (Object.keys(PANELS) as StepId[]).find((step) => PANELS[step].some(([id]) => id === panel))!;

export function ReportEditor() {
  const workspace = useWorkspace();
  const { draft, update, updateWithUndo, target, clearTarget, go } = workspace;
  const { preview, failed, retry } = usePreview(draft, false);
  const pages = usePages(draft);
  const [panel, setPanel] = useState<PanelName>("periksa");
  /** Di layar sempit, panel menutupi kertas dan hanya dibuka saat perlu. */
  const [open, setOpen] = useState(false);
  const [spot, setSpot] = useState("");
  const [seen, setSeen] = useState("sampul");
  const [reference, setReference] = useState("");
  const paper = useRef<PaperHandle>(null);
  const pane = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLDivElement>(null);
  const templates = useOpenTemplate();

  const show = useCallback((outline: string) => {
    // Halaman yang baru dinyalakan muncul setelah gambar berikutnya.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const area = pane.current;
        const page = area?.querySelector(`[data-outline="${CSS.escape(outline)}"]`);
        if (!area || !page) return;
        // Hanya kertasnya yang digulir. scrollIntoView ikut menggeser kerangka layar di ponsel.
        const top = page.getBoundingClientRect().top - area.getBoundingClientRect().top;
        area.scrollBy({ top: top - 24, behavior: calm ? "auto" : "smooth" });
      }),
    );
  }, []);

  const openPanel = (name: PanelName, focus = "") => {
    setPanel(name);
    setReference(focus);
    setOpen(true);
  };

  useEffect(() => {
    if (!target) return;
    /* eslint-disable react-hooks/set-state-in-effect -- tujuan datang dari halaman lain */
    if (target.panel) setPanel(target.panel);
    if (target.reference) {
      setReference(target.reference);
      setOpen(true);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    if (target.key) {
      paper.current?.focus(target.key, target.at);
      setOpen(false);
    }
    clearTarget();
  }, [target, clearTarget]);

  useEffect(() => {
    if (!reference) return;
    const field = document.getElementById(reference);
    field?.focus();
    field?.scrollIntoView({ block: "center" });
  }, [reference, panel]);

  // Daftar isi mengikuti halaman yang sedang dilihat.
  useEffect(() => {
    const area = pane.current;
    if (!area) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const line = area.getBoundingClientRect().top + area.clientHeight * 0.35;
      let last = "sampul";
      for (const page of area.querySelectorAll<HTMLElement>("[data-outline]"))
        if (page.getBoundingClientRect().top <= line) last = page.dataset.outline!;
      setSeen(last);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(read);
    };
    area.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      area.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  function openIssue(issue: Issue) {
    if (issue.place === "pustaka") openPanel("pustaka", issue.target);
    else go({ key: issue.target });
  }

  const steps = stepsOf(draft);
  const step = stepOf(panel);
  /** Di ponsel, daftar isi ikut di langkah Isi karena tidak ada tempat di samping kertas. */
  const tabs = PANELS[step];

  function pickStep(id: StepId) {
    openPanel(PANELS[id][0][0]);
    if (id === "identitas") show("sampul");
  }
  const outline = (
    <Outline
      draft={draft}
      current={seen}
      paper={paper}
      onShow={(id) => {
        setOpen(false);
        show(id);
      }}
    />
  );

  return (
    <EditorProvider value={{ draft, preview, update, updateWithUndo }}>
      <div className="relative flex min-h-0 grow">
        <div className="flex w-60 shrink-0 flex-col 2xl:w-66 border-r border-line max-xl:hidden">
          <div className="border-b border-line p-3">
            <StepList steps={steps} active={step} onPick={pickStep} />
          </div>
          <div className="min-h-0 grow overflow-y-auto p-3">{outline}</div>
        </div>

        <main className="flex min-w-0 grow flex-col">
          <Toolbar
            draft={draft}
            preview={preview}
            spot={spot}
            paper={paper}
            undo={workspace.undo}
            redo={workspace.redo}
            canUndo={workspace.canUndo}
            canRedo={workspace.canRedo}
            updateWithUndo={updateWithUndo}
            onReferences={(key) => openPanel("pustaka", key)}
            onHint={workspace.hint}
          />
          <OfflineNotice failed={failed} retry={retry} />
          <div
            ref={pane}
            role="region"
            aria-label="Kertas laporan"
            tabIndex={-1}
            className="min-h-0 grow scroll-pt-6 overflow-y-auto bg-well pt-4 pb-32 outline-none sm:px-6 sm:pt-6"
          >
            <h1 className="sr-only">Laporan</h1>
            <div className="mx-auto max-w-[50rem]">
              <Paper
                ref={paper}
                draft={draft}
                preview={preview}
                pages={pages}
                update={update}
                onSpot={setSpot}
                onError={workspace.fail}
                onReferences={() => openPanel("pustaka")}
              />
            </div>
          </div>
        </main>

        <aside
          aria-label="Panel laporan"
          className={`flex flex-col bg-paper max-xl:absolute max-xl:inset-x-0 max-xl:bottom-0 max-xl:z-10 max-xl:max-h-[75%] max-xl:rounded-t-2xl max-xl:shadow-pop xl:w-[19rem] 2xl:w-[21rem] xl:shrink-0 xl:border-l xl:border-line ${open ? "" : "max-xl:hidden"}`}
        >
          <div className="flex min-h-14 shrink-0 items-center justify-between gap-3 px-5 pt-2 xl:pt-0">
            <p className="text-lg font-bold tracking-tight">{TITLES[step]}</p>
            <Button kind="quiet" className="-mr-3 xl:hidden" onClick={() => setOpen(false)}>
              Lihat kertas
            </Button>
          </div>
          {tabs.length > 1 ? (
          <div
            role="tablist"
            aria-label="Panel"
            className="flex shrink-0 gap-5 border-b border-line px-5"
          >
            {step === "isi" && (
              <button
                type="button"
                role="tab"
                id="tab-isi"
                aria-selected={panel === "isi"}
                aria-controls="panel-isi"
                className={`${TAB} xl:hidden`}
                onClick={() => openPanel("isi")}
              >
                Daftar isi
              </button>
            )}
            {tabs.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`tab-${id}`}
                aria-selected={panel === id}
                aria-controls="panel-isi"
                className={`${TAB} ${panel === "isi" && id === "periksa" ? "xl:border-cover xl:text-ink" : ""}`}
                onClick={() => openPanel(id)}
              >
                {label}
              </button>
            ))}
          </div>
          ) : (
            <div className="shrink-0 border-b border-line" />
          )}
          <div
            ref={side}
            id="panel-isi"
            role="tabpanel"
            aria-label="Isi panel"
            data-testid="panel"
            className="relative min-h-0 grow overflow-y-auto px-5 pt-5 pb-10"
          >
            {panel === "isi" && <div className="xl:hidden">{outline}</div>}
            {(panel === "periksa" || panel === "isi") && (
              <div className={panel === "isi" ? "max-xl:hidden" : ""}>
                <Checklist spot={spot} onOpen={openIssue} />
              </div>
            )}
            {panel === "format" && (
              <FormatPanel
                name={kindOf(draft)}
                onTemplate={templates.open}
                onShow={(id) => {
                  setOpen(false);
                  show(id);
                }}
              />
            )}
            {panel === "pustaka" && <ReferencesPanel focus={reference} />}
            {panel === "data" && <IdentityPanel />}
            {panel === "gambar" && <FiguresPanel onOpen={(key) => go({ key })} />}
            {panel === "unduh" && <ExportPanel onMissing={() => openPanel("periksa")} />}
          </div>
        </aside>
      </div>

      <StepBar
        steps={steps}
        active={open ? step : null}
        onPick={(id) => (open && step === id ? setOpen(false) : pickStep(id))}
      />

      {workspace.pasting && (
        <ImportDialog
          onClose={() => workspace.setPasting(false)}
          onDone={(chapterId) => {
            if (chapterId) show(chapterId);
          }}
        />
      )}
      {templates.dialog}
    </EditorProvider>
  );
}
