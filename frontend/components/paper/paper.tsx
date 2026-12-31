"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
} from "react";
import { DrawDialog } from "@/components/draw-dialog";
import { DRAWINGS, newDrawing, readDrawing, type Drawing } from "@/lib/drawing";
import { isCoursework, newBlock } from "@/lib/draft";
import { chapterHeading, isAppendix, numberChapters, referencesTitle } from "@/lib/headings";
import { compressImage } from "@/lib/images";
import { addSection, insertNear, locate, ownerOf, writeText } from "@/lib/paper";
import { TELKOM_PROGRAMS } from "@/lib/telkom";
import { roman } from "@/lib/text";
import type { Draft, PageNumbers, Preview } from "@/lib/types";
import { REMEMBERED, rememberProfile, type Update } from "@/lib/use-draft";
import { BOOK, ChapterBody, COURSEWORK } from "./blocks";
import { PaperContext, type PaperActions } from "./context";
import { Cover } from "./cover";
import { frontPages } from "./front";
import { placeCaret } from "./rich-dom";
import { RichText } from "./rich-text";
import { cm, Heading, PaperButton, pt, Sheet } from "./sheet";

const EMPTY: Preview["assets"] = {};
const NO_EQUATIONS: Preview["equations"] = {};

type Pending = { key: string; at: number; end?: number };

const textsIn = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>("[data-key]")];
const find = (root: HTMLElement | null, key: string) =>
  root?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);

/** Isian identitas yang diketik di sampul diingat, dan fakultas ikut program studinya. */
function rememberCover(draft: Draft, key: string, value: string) {
  const field = key.slice("sampul:".length);
  if (!(REMEMBERED as readonly string[]).includes(field)) return;
  void rememberProfile({ [field]: value });
  const known: string[] = ["", ...Object.values(TELKOM_PROGRAMS)];
  const faculty = field === "study_program" && TELKOM_PROGRAMS[value.trim()];
  if (faculty && draft.format.guideline === "telkom" && known.includes(draft.identity.faculty)) {
    draft.identity.faculty = faculty;
    void rememberProfile({ faculty });
  }
}

function Bibliography({ draft, preview }: { draft: Draft; preview: Preview }) {
  const style = draft.format.citation_style;
  return (
    <ul style={{ lineHeight: 1.15 }}>
      {preview.bibliography.map((entry) => (
        <li key={entry.key} className="flex break-words" style={{ marginBottom: pt(8) }}>
          {style === "ieee" && (
            <span className="shrink-0" style={{ width: cm(1.1) }}>
              {preview.citations[entry.key]}
            </span>
          )}
          <span
            className="min-w-0"
            style={style === "apa" ? { paddingLeft: cm(1), textIndent: cm(-1) } : undefined}
          >
            {entry.runs.map((run, index) =>
              run.italic ? <em key={index}>{run.text}</em> : <span key={index}>{run.text}</span>,
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

export type PaperHandle = Pick<PaperActions, "draw" | "focus" | "run" | "write">;

/** Gambar yang sedang dibuat atau diubah di jendela gambar. */
type Sketching = { key: string; block?: string; drawing: Drawing; caption: string };

/** Laporan seperti di Word: diklik lalu diketik. Satu lembar per bab. */
export function Paper({
  ref,
  draft,
  preview,
  pages,
  update,
  onSpot,
  onError,
  onReferences,
}: {
  ref?: Ref<PaperHandle>;
  draft: Draft;
  preview: Preview | null;
  pages: PageNumbers | null;
  update: Update;
  /** Alamat teks tempat kursor berada. */
  onSpot: (key: string) => void;
  onError: (message: string) => void;
  onReferences: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const pending = useRef<Pending | null>(null);
  /** Teks yang sedang diketik, untuk dilanjutkan kalau susunan sampul berganti di bawah kursor. */
  const typing = useRef("");
  const [, redraw] = useState(0);
  const latest = useRef(draft);
  useEffect(() => {
    latest.current = draft;
  }, [draft]);
  const [sketching, setSketching] = useState<Sketching | null>(null);

  const apply = useCallback(() => {
    const wanted = pending.current;
    const element = wanted && find(root.current, wanted.key);
    if (!wanted || !element) return;
    pending.current = null;
    element.focus({ preventScroll: true });
    if (element.isContentEditable) placeCaret(element, wanted.at, wanted.end);
    else if (element instanceof HTMLInputElement && element.type === "text") {
      const caret = wanted.at < 0 ? element.value.length : wanted.at;
      element.setSelectionRange(caret, wanted.end ?? caret);
    }
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const box = element.getBoundingClientRect();
    if (box.top < 150 || box.bottom > window.innerHeight - 120)
      element.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  }, []);

  // Isian baru, misalnya anggota kelompok, baru muncul setelah pratinjau selesai.
  useEffect(apply);

  const actions = useMemo<PaperActions>(() => {
    const focus = (key: string, at = -1, end?: number) => {
      pending.current = { key, at, end };
      redraw((count) => count + 1);
    };
    const run: PaperActions["run"] = (recipe, separate) => {
      let next: Pending | null = null;
      update((copy) => {
        next = recipe(copy) ?? null;
      }, separate);
      if (next) focus((next as Pending).key, (next as Pending).at);
    };
    return {
      focus,
      run,
      write(key, value, at, end) {
        update((copy) => {
          writeText(copy, key, value);
          if (key.startsWith("sampul:")) rememberCover(copy, key, value);
        });
        if (at !== undefined) focus(key, at, end);
      },
      step(from, offset, at) {
        if (!root.current) return false;
        const all = textsIn(root.current);
        let index = all.indexOf(from) + offset;
        // Tombol file gambar dilewati saat berpindah dengan panah.
        while (all[index] && !all[index].isContentEditable && all[index].tagName !== "INPUT")
          index += offset;
        const next = all[index];
        if (!next) return false;
        focus(next.dataset.key!, at === "start" ? 0 : -1);
        return true;
      },
      draw(key, kind, text, separate) {
        const id = ownerOf(key)?.id;
        const block = id ? locate(latest.current, id)?.block : undefined;
        const figure = block?.type === "figure" && !separate ? block : undefined;
        const drawing = readDrawing(figure?.drawing) ?? newDrawing(kind, text);
        const caption = DRAWINGS.find((item) => item.kind === drawing.kind)!.caption;
        setSketching({ key, block: figure?.id, drawing, caption: figure?.caption || caption });
      },
      async addImage(key, file) {
        const owner = ownerOf(key);
        if (owner?.kind !== "isi") {
          onError("Klik dulu bagian isi laporan, lalu tempel gambarnya di sana.");
          return;
        }
        let image: string;
        try {
          image = await compressImage(file);
        } catch (reason) {
          onError(reason instanceof Error ? reason.message : "Gambar gagal dibaca.");
          return;
        }
        run((copy) => {
          const block = locate(copy, owner.id)?.block;
          if (block?.type === "figure") {
            block.image = image;
            block.drawing = null;
            return { key: `ket:${block.id}`, at: -1 };
          }
          const figure = newBlock("figure");
          if (figure.type === "figure") figure.image = image;
          insertNear(copy, owner.id, figure);
          return { key: `ket:${figure.id}`, at: 0 };
        }, true);
      },
    };
  }, [onError, update]);

  const sketched = sketching?.block ? locate(draft, sketching.block)?.block : undefined;
  const sketchedFigure = sketched?.type === "figure" ? sketched.drawing : null;

  const coverLines = preview?.cover;
  useEffect(() => {
    if (typing.current.startsWith("sampul:") && document.activeElement === document.body)
      actions.focus(typing.current);
  }, [coverLines, actions]);

  useImperativeHandle(ref, () => actions, [actions]);

  const labels = useMemo(
    () => ({ assets: preview?.assets ?? EMPTY, citations: preview?.citations ?? EMPTY }),
    [preview?.assets, preview?.citations],
  );
  const equations = preview?.equations ?? NO_EQUATIONS;
  const value = useMemo(() => ({ actions, labels, equations }), [actions, labels, equations]);

  const coursework = isCoursework(draft);
  const layout = useMemo(
    () => (coursework ? COURSEWORK : { ...BOOK, boldCaption: draft.format.guideline === "telkom" }),
    [coursework, draft.format.guideline],
  );
  const running = draft.format.chapter_style === "angka";
  const cited = preview && preview.bibliography.length > 0;

  const addButton = (chapterId: string) => (
    <PaperButton
      className="mt-6"
      onClick={() =>
        actions.run((copy) => addSection(copy, chapterId), true)
      }
    >
      Tambah subbab
    </PaperButton>
  );

  const chapters = numberChapters(draft.chapters);
  const main = chapters.filter(({ number }) => !isAppendix(number));
  const extra = chapters.filter(({ number }) => isAppendix(number));
  type Numbered = (typeof chapters)[number];

  const runningChapter = ({ number, chapter }: Numbered) => (
    <div key={chapter.id} data-outline={chapter.id}>
      <h3
        className="flex font-bold"
        style={{ fontSize: pt(14), marginTop: pt(18), marginBottom: pt(6) }}
      >
        <span className="mr-[0.4em] shrink-0" style={{ minWidth: cm(0.8) }}>
          {chapterHeading(draft.format, number, "")[0]}
        </span>
        <RichText
          k={`bab:${chapter.id}`}
          value={chapter.title}
          label={isAppendix(number) ? `Judul lampiran ${number}` : `Judul bagian ${number}`}
          hint={isAppendix(number) ? "Judul lampiran" : "Judul bagian"}
          className="min-w-0 grow"
        />
      </h3>
      <ChapterBody chapter={chapter} number={number} layout={layout} />
    </div>
  );

  const chapterSheet = ({ number, chapter }: Numbered) => (
    <Sheet
      key={chapter.id}
      draft={draft}
      number={pages?.sheets[chapter.id]}
      opening
      outline={chapter.id}
    >
      <Heading>
        {chapterHeading(draft.format, number, "")[0]}
        <RichText
          k={`bab:${chapter.id}`}
          value={chapter.title}
          label={isAppendix(number) ? `Judul lampiran ${number}` : `Judul bab ${number}`}
          hint={isAppendix(number) ? "Judul lampiran" : "Judul bab"}
          caps
        />
      </Heading>
      <ChapterBody chapter={chapter} number={number} layout={layout} />
      {addButton(chapter.id)}
    </Sheet>
  );

  const bibliography = (
    <button
      type="button"
      className="block w-full cursor-pointer rounded-sm text-left hover:bg-well"
      aria-label="Ubah daftar pustaka"
      onClick={onReferences}
    >
      {cited && <Bibliography draft={draft} preview={preview} />}
    </button>
  );

  return (
    <PaperContext.Provider value={value}>
      <div
        ref={root}
        data-paper
        className="space-y-5"
        style={{ "--judul": coursework ? 12 : 14 } as CSSProperties}
        onFocusCapture={(event) => {
          const key = (event.target as HTMLElement).closest<HTMLElement>("[data-key]")?.dataset.key;
          if (key) onSpot(key);
          typing.current = key ?? "";
        }}
        onBlurCapture={(event) => {
          // Elemen yang hilang dari halaman bukan berarti pengguna selesai mengetik di sana.
          if ((event.target as HTMLElement).isConnected) typing.current = "";
        }}
        onPointerDownCapture={() => {
          pending.current = null;
        }}
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes("Files")) event.preventDefault();
        }}
        onDrop={(event) => {
          const file = [...event.dataTransfer.files].find((item) => item.type.startsWith("image/"));
          if (!file) return;
          event.preventDefault();
          event.stopPropagation();
          const target = event.target as HTMLElement;
          const near =
            target.closest<HTMLElement>("[data-drop]")?.dataset.drop ??
            target.closest<HTMLElement>("[data-key]")?.dataset.key ??
            target.closest("section")?.querySelector<HTMLElement>("[data-key]")?.dataset.key;
          actions.addImage(near ?? "sampul:title", file);
        }}
      >
        <Sheet draft={draft} plainFooter outline="sampul">
          <Cover draft={draft} preview={preview} />
        </Sheet>
        {frontPages(draft, labels, pages?.starts).map(({ key, content }, index) => (
          <Sheet
            key={key}
            draft={draft}
            number={pages?.sheets[key] ?? roman(index + 1).toLowerCase()}
            opening={!running}
            outline={`depan:${key}`}
          >
            {content}
          </Sheet>
        ))}
        {running ? (
          <Sheet draft={draft} number={pages?.sheets.naskah}>
            {main.map(runningChapter)}
            {cited && (
              <div data-outline="pustaka">
                <h3
                  className="font-bold"
                  style={{ fontSize: pt(14), marginTop: pt(18), marginBottom: pt(6) }}
                >
                  {referencesTitle(draft).filter(Boolean).join("   ")}
                </h3>
                {bibliography}
              </div>
            )}
            {extra.map(runningChapter)}
          </Sheet>
        ) : (
          <>
            {main.map(chapterSheet)}
            {cited && (
              <Sheet draft={draft} number={pages?.sheets.pustaka} opening outline="pustaka">
                <Heading>DAFTAR PUSTAKA</Heading>
                {bibliography}
              </Sheet>
            )}
            {extra.map(chapterSheet)}
          </>
        )}
      </div>
      {sketching && (
        <DrawDialog
          initial={sketching.drawing}
          caption={sketching.caption}
          isNew={!readDrawing(sketchedFigure)}
          onClose={() => setSketching(null)}
          onSave={(drawing, image, caption) =>
            actions.run((copy) => {
              const drawn = { image, caption, drawing: JSON.stringify(drawing) };
              const existing = sketching.block && locate(copy, sketching.block)?.block;
              if (existing && existing.type === "figure") {
                Object.assign(existing, drawn);
                return { key: `ket:${existing.id}`, at: -1 };
              }
              const owner = ownerOf(sketching.key);
              const near =
                owner?.kind === "bab"
                  ? copy.chapters.find((chapter) => chapter.id === owner.id)?.sections[0]?.id
                  : owner?.id;
              if (!near) return null;
              const figure = Object.assign(newBlock("figure"), drawn);
              insertNear(copy, near, figure);
              return { key: `ket:${figure.id}`, at: -1 };
            }, true)
          }
        />
      )}
    </PaperContext.Provider>
  );
}
