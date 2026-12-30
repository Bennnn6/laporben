"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Issue } from "@/lib/checks";
import { findIssues } from "@/lib/checks";
import { useOpenTemplate } from "./start/template-dialog";
import { kindOf, usePreview } from "@/lib/use-draft";
import { EditorProvider } from "./form/context";
import { ImportDialog } from "./form/import-dialog";
import { Outline } from "./outline";
import { Checklist } from "./panel/checklist";
import { FormatPanel } from "./panel/format";
import { IdentityPanel } from "./panel/identity";
import { ReferencesPanel } from "./panel/references";
import { Paper, type PaperHandle } from "./paper/paper";
import { Toolbar } from "./paper/toolbar";
import { OfflineNotice, useWorkspace, type PanelName } from "./workspace";

const PANELS: [PanelName, label: string, short: string][] = [
  ["periksa", "Yang kurang", "Kurang"],
  ["format", "Format", "Format"],
  ["pustaka", "Pustaka", "Pustaka"],
  ["data", "Data", "Data"],
];

export function ReportEditor() {
  const workspace = useWorkspace();
  const { draft, update, updateWithUndo, target, clearTarget, go } = workspace;
  const { preview, failed, retry } = usePreview(draft, false);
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
        pane.current
          ?.querySelector(`[data-outline="${CSS.escape(outline)}"]`)
          ?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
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

  const missing = findIssues(draft).length;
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
        <div className="w-64 shrink-0 overflow-y-auto px-4 py-6 max-xl:hidden">{outline}</div>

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
          />
          <OfflineNotice failed={failed} retry={retry} />
          <div
            ref={pane}
            role="region"
            aria-label="Kertas laporan"
            tabIndex={-1}
            className="min-h-0 grow scroll-pt-6 overflow-y-auto pt-4 pb-32 outline-none sm:px-6 sm:pt-6"
          >
            <h1 className="sr-only">Laporan</h1>
            <div className="mx-auto max-w-[50rem]">
              <Paper
                ref={paper}
                draft={draft}
                preview={preview}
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
          className={`flex flex-col bg-paper max-xl:absolute max-xl:inset-x-0 max-xl:bottom-0 max-xl:z-10 max-xl:max-h-[75%] max-xl:rounded-t-2xl max-xl:shadow-pop xl:w-[21rem] xl:shrink-0 xl:border-l xl:border-desk-deep ${open ? "" : "max-xl:hidden"}`}
        >
          <div
            role="tablist"
            aria-label="Panel"
            className="flex h-[3.7rem] shrink-0 items-center gap-0.5 border-b border-desk-deep px-3 max-xl:hidden"
          >
            {PANELS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`tab-${id}`}
                aria-selected={panel === id || (panel === "isi" && id === "periksa")}
                aria-controls="panel-isi"
                className="min-h-10 rounded-lg px-2.5 text-[0.95rem] whitespace-nowrap font-medium text-soft hover:text-ink aria-selected:bg-tint aria-selected:font-semibold aria-selected:text-cover"
                onClick={() => openPanel(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between px-5 pt-3 xl:hidden">
            <p className="text-lg font-bold">
              {panel === "isi" ? "Isi laporan" : PANELS.find(([id]) => id === panel)?.[1]}
            </p>
            <button
              type="button"
              className="min-h-11 px-2 font-semibold text-cover"
              onClick={() => setOpen(false)}
            >
              Tutup
            </button>
          </div>
          <div
            ref={side}
            id="panel-isi"
            role="tabpanel"
            aria-label="Isi panel"
            data-testid="panel"
            className="min-h-0 grow overflow-y-auto px-5 pt-5 pb-10 max-xl:pt-2"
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
          </div>
        </aside>
      </div>

      <nav
        aria-label="Panel"
        className="z-20 flex shrink-0 border-t border-desk-deep bg-paper xl:hidden"
      >
        {([["isi", "Isi", "Isi"], ...PANELS] as typeof PANELS).map(([id, label, short]) => {
          const active = open && panel === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              aria-label={label}
              className="min-h-13 flex-1 text-sm font-semibold text-soft aria-pressed:bg-tint aria-pressed:text-cover"
              onClick={() => (active ? setOpen(false) : openPanel(id))}
            >
              {short}
              {id === "periksa" && missing > 0 && ` (${missing})`}
            </button>
          );
        })}
      </nav>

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
