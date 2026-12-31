"use client";

import { memo } from "react";
import { kindFor, readDrawing } from "@/lib/drawing";
import { guideFor } from "@/lib/guide";
import { isFilled } from "@/lib/draft";
import { insertNew, locate } from "@/lib/paper";
import { sectionNumbers, type SectionNumber } from "@/lib/headings";
import { calculate, chartText, numericColumns } from "@/lib/table";
import type { Block, BlockOf, Chapter, Section } from "@/lib/types";
import { Formula } from "@/components/preview/formula";
import { usePaper } from "./context";
import { RichText } from "./rich-text";
import { cm, PAPER_BUTTON, PaperButton, pt } from "./sheet";

export type Layout = { indent: number; table: number; boldThird: boolean; boldCaption: boolean };
/** Sama dengan setup_styles di backend/app/docx_engine/styles.py. */
export const BOOK: Layout = { indent: 1, table: 11, boldThird: false, boldCaption: false };
export const COURSEWORK: Layout = { indent: 1.27, table: 10, boldThird: true, boldCaption: false };

/** Alat di bawah gambar, tabel, dan rumus. Muncul saat bloknya disentuh atau dipilih. */
const TOOLS =
  "mt-2 flex flex-wrap items-center justify-center gap-1.5 font-sans group-focus-within/block:flex";

function Caption({ block, layout }: { block: BlockOf<"figure"> | BlockOf<"table">; layout: Layout }) {
  const { labels } = usePaper();
  const kind = block.type === "figure" ? "gambar" : "tabel";
  return (
    <figcaption
      className="text-center"
      style={{ fontSize: "0.92em", lineHeight: 1.2, marginBlock: pt(6) }}
    >
      <b>{labels.assets[block.id]}</b>{" "}
      <RichText
        as="span"
        k={`ket:${block.id}`}
        value={block.caption}
        label={`Keterangan ${kind}`}
        hint={`Tulis keterangan ${kind}`}
        className={layout.boldCaption ? "font-bold" : ""}
      />
    </figcaption>
  );
}

function Source({ block }: { block: BlockOf<"figure"> | BlockOf<"table"> }) {
  const shown = block.source.trim();
  return (
    <p
      className={`${block.type === "figure" ? "text-center" : ""} ${shown ? "" : "hidden group-focus-within/block:block"}`}
      style={{ fontSize: pt(10), lineHeight: 1.15, marginTop: pt(3) }}
    >
      {!/^sumber/i.test(shown) && "Sumber: "}
      <RichText
        as="span"
        k={`sumber:${block.id}`}
        value={block.source}
        label="Sumber"
        hint={block.type === "table" ? "hasil perhitungan (boleh kosong)" : "dokumentasi pribadi (boleh kosong)"}
      />
    </p>
  );
}

function FigureView({
  block,
  layout,
  topic,
}: {
  block: BlockOf<"figure">;
  layout: Layout;
  topic: string;
}) {
  const { actions } = usePaper();
  const drawing = readDrawing(block.drawing);
  return (
    <figure
      className="group/block"
      style={{ marginBlock: pt(12) }}
      onPaste={(event) => {
        const file = [...event.clipboardData.files].find((item) => item.type.startsWith("image/"));
        if (!file) return;
        event.preventDefault();
        actions.addImage(`ket:${block.id}`, file);
      }}
    >
      {drawing && block.image ? (
        <button
          type="button"
          data-key={block.id}
          aria-label="Ubah isi gambar"
          title="Klik untuk mengubah isinya"
          className="block w-full rounded-sm hover:bg-well"
          onClick={() => actions.draw(`ket:${block.id}`, drawing.kind)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- gambar buatan sendiri */}
          <img
            src={block.image}
            alt={block.caption || "Diagram laporan"}
            className="mx-auto object-contain mix-blend-multiply"
            style={{ maxHeight: cm(12) }}
          />
        </button>
      ) : (
        <label
          data-drop={block.id}
          className="relative block cursor-pointer rounded-sm has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-cover"
        >
          {block.image ? (
            // eslint-disable-next-line @next/next/no-img-element -- data URL dari pengguna
            <img
              src={block.image}
              alt={block.caption || "Gambar laporan"}
              className="mx-auto object-contain"
              style={{ maxHeight: cm(12) }}
            />
          ) : (
            <span className="grid min-h-40 place-items-center rounded-lg border-2 border-dashed border-line px-4 text-center font-sans text-[0.95rem] leading-snug text-soft hover:border-cover hover:bg-well">
              <span>
                <span className="font-semibold text-cover underline underline-offset-4">
                  Pilih gambar
                </span>
                <span className="mt-1 block">atau tempel tangkapan layar dengan Ctrl+V</span>
              </span>
            </span>
          )}
          <input
            type="file"
            data-key={block.id}
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            aria-label={block.image ? "Ganti gambar" : "Pilih gambar"}
            onChange={(event) => {
              const [file] = event.target.files ?? [];
              event.target.value = "";
              if (file) actions.addImage(`ket:${block.id}`, file);
            }}
          />
          {block.image && (
            <span
              className={`${PAPER_BUTTON} absolute right-2 bottom-2 opacity-0 group-focus-within/block:opacity-100 group-hover/block:opacity-100`}
            >
              Ganti gambar
            </span>
          )}
        </label>
      )}
      {!block.image && (
        <div className={TOOLS}>
          <PaperButton onClick={() => actions.draw(`ket:${block.id}`, kindFor(topic))}>
            Buat grafik atau diagram
          </PaperButton>
        </div>
      )}
      <Caption block={block} layout={layout} />
      <Source block={block} />
    </figure>
  );
}

function TableView({ block, layout }: { block: BlockOf<"table">; layout: Layout }) {
  const { actions } = usePaper();
  const numeric = numericColumns(block.rows);
  const width = block.headers.length;
  const results = calculate(block.headers, block.rows);
  const isCounted = JSON.stringify(results) === JSON.stringify(block.rows);
  const chart = chartText(block.headers, block.rows);

  /** Baris dan kolom tempat kursor, dibaca dari sel yang sedang dipilih. */
  const spot = () => {
    const [kind, id, row, column] = (
      (document.activeElement as HTMLElement | null)?.dataset.key ?? ""
    ).split(":");
    return kind === "sel" && id === block.id
      ? { row: Number(row), column: Number(column) }
      : { row: block.rows.length, column: width - 1 };
  };
  const change = (recipe: (grid: string[][], at: ReturnType<typeof spot>) => [number, number]) => {
    const at = spot();
    actions.run((draft) => {
      const target = locate(draft, block.id)?.block;
      if (target?.type !== "table") return;
      const grid = [target.headers, ...target.rows];
      const [row, column] = recipe(grid, at);
      [target.headers, ...target.rows] = grid;
      return { key: `sel:${block.id}:${row}:${column}`, at: -1 };
    }, true);
  };

  const cell = (value: string, row: number, column: number) => (
    <RichText
      k={`sel:${block.id}:${row}:${column}`}
      value={value}
      label={row ? `Baris ${row}, kolom ${column + 1}` : `Judul kolom ${column + 1}`}
      hint={row ? "" : `Kolom ${column + 1}`}
      className="min-w-[2.5em]"
    />
  );
  const padding = { padding: `${pt(2)} ${pt(6)}` };

  return (
    <figure className="group/block" style={{ marginBlock: pt(12) }}>
      <Caption block={block} layout={layout} />
      <div
        role="group"
        aria-label="Tabel"
        // Tabel lebar bisa digeser dengan papan ketik.
        tabIndex={0}
        className="overflow-x-auto"
      >
        <table
          className="mx-auto border-collapse"
          style={{ fontSize: pt(layout.table), lineHeight: 1.25 }}
        >
          <thead>
            <tr>
              {block.headers.map((value, column) => (
                <th key={column} className="border border-black bg-[#d0cece]" style={padding}>
                  {cell(value, 0, column)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, r) => (
              <tr key={r}>
                {row.map((value, column) => (
                  <td
                    key={column}
                    className={`border border-black ${numeric[column] ? "text-center" : ""}`}
                    style={padding}
                  >
                    {cell(value, r + 1, column)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Source block={block} />
      <div className={`${TOOLS} ${isFilled(block) ? "hidden" : ""}`}>
        <PaperButton
          disabled={block.rows.length >= 200}
          onClick={() =>
            change((grid, { row, column }) => {
              grid.splice(row + 1, 0, grid[0].map(() => ""));
              return [row + 1, column];
            })
          }
        >
          Tambah baris
        </PaperButton>
        <PaperButton
          disabled={width >= 12}
          onClick={() =>
            change((grid, { row, column }) => {
              grid.forEach((cells) => cells.splice(column + 1, 0, ""));
              return [row, column + 1];
            })
          }
        >
          Tambah kolom
        </PaperButton>
        <PaperButton
          disabled={block.rows.length < 2}
          onClick={() =>
            change((grid, { row, column }) => {
              const target = Math.max(1, row);
              grid.splice(target, 1);
              return [Math.min(target, grid.length - 1), column];
            })
          }
        >
          Hapus baris
        </PaperButton>
        <PaperButton
          disabled={width < 2}
          onClick={() =>
            change((grid, { row, column }) => {
              grid.forEach((cells) => cells.splice(column, 1));
              return [row, Math.min(column, grid[0].length - 1)];
            })
          }
        >
          Hapus kolom
        </PaperButton>
        {results && !isCounted && (
          <PaperButton
            onClick={() =>
              actions.run((draft) => {
                const target = locate(draft, block.id)?.block;
                if (target?.type === "table") target.rows = results;
              }, true)
            }
          >
            Hitung otomatis
          </PaperButton>
        )}
        {chart && (
          <PaperButton onClick={() => actions.draw(`ket:${block.id}`, "grafik", chart)}>
            Buat grafik
          </PaperButton>
        )}
        <span className="text-sm text-soft">Bisa tempel langsung dari Excel.</span>
      </div>
    </figure>
  );
}

/** Potongan rumus yang paling sering dipakai. Kursor ditaruh di tanda `|`. */
const SNIPPETS: [name: string, shown: string, text: string][] = [
  ["Pecahan", "a / b", "(|) / ()"],
  ["Pangkat", "x²", "^{|}"],
  ["Indeks bawah", "xₙ", "_{|}"],
  ["Akar", "√x", "sqrt(|)"],
  ["Kali", "×", " * |"],
  ["Log", "log", "log_{10}(|)"],
];

function EquationView({ block }: { block: BlockOf<"equation"> }) {
  const { actions, equations, labels } = usePaper();
  const node = equations[block.id];
  const number = (labels.assets[block.id] ?? "").replace("Persamaan ", "");

  const insert = (text: string) => {
    const input = document.querySelector<HTMLInputElement>(`input[data-key="${block.id}"]`);
    if (!input) return;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    const [before, after] = text.split("|");
    const caret = start + before.length;
    const next = input.value.slice(0, start) + before + after + input.value.slice(end);
    actions.write(block.id, next, caret);
  };

  return (
    <div className="group/block" style={{ marginBlock: pt(6) }}>
      <label className="grid cursor-text grid-cols-[1fr_auto_1fr] items-center">
        <span className="col-start-2">
          {node && block.text.trim() ? (
            <Formula node={node} />
          ) : (
            <span className="font-sans text-[0.95rem] text-soft group-focus-within/block:hidden">
              Klik untuk menulis rumus
            </span>
          )}
        </span>
        <span className="text-right">{block.numbered && number}</span>
        <input
          data-key={block.id}
          className="col-span-3 mt-2 w-full rounded-md border-2 border-cover bg-paper px-3 py-2 font-mono text-base outline-none not-focus:sr-only"
          aria-label="Rumus"
          value={block.text}
          maxLength={2000}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          placeholder="P_n = P_0 * (1 + r)^n"
          onChange={(event) => actions.write(block.id, event.target.value)}
          onKeyDown={(event) => {
            const offset = { ArrowUp: -1, ArrowDown: 1, Enter: 1 }[event.key] as -1 | 1 | undefined;
            if (offset && actions.step(event.currentTarget, offset, offset < 0 ? "end" : "start"))
              event.preventDefault();
          }}
        />
      </label>
      <div className={`${TOOLS} hidden`}>
        {SNIPPETS.map(([name, shown, text]) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            className={PAPER_BUTTON}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => insert(text)}
          >
            {shown}
          </button>
        ))}
        <PaperButton
          onClick={() =>
            actions.run((draft) => {
              const target = locate(draft, block.id)?.block;
              if (target?.type === "equation") target.numbered = !target.numbered;
            })
          }
        >
          {block.numbered ? "Tanpa nomor" : "Beri nomor"}
        </PaperButton>
      </div>
    </div>
  );
}

const BlockView = memo(function BlockView({
  block,
  layout,
  hint,
  topic,
}: {
  block: Block;
  layout: Layout;
  hint: string;
  /** Judul subbabnya, untuk menebak jenis gambar yang dibutuhkan. */
  topic: string;
}) {
  switch (block.type) {
    case "paragraph":
      return (
        <RichText
          as="p"
          k={block.id}
          value={block.text}
          label="Paragraf"
          hint={hint}
          ghost="Lanjutkan menulis, atau sisipkan gambar dan tabel dari alat di atas"
          className="text-justify hyphens-none"
          // Kalimat yang menyambung rumus tidak menjorok, sama seperti di Word.
          style={{ textIndent: /^\s*\p{Ll}/u.test(block.text) ? 0 : cm(layout.indent) }}
        />
      );
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List
          className={`text-justify ${block.ordered ? "list-decimal" : "list-disc"}`}
          style={{ paddingLeft: cm(1) }}
        >
          {block.items.map((item, index) => (
            <li key={index}>
              <RichText
                k={`${block.id}:${index}`}
                value={item}
                label={`Butir ${index + 1}`}
                hint={index === 0 ? hint : ""}
                ghost="Butir berikutnya. Tekan Enter sekali lagi untuk selesai"
              />
            </li>
          ))}
        </List>
      );
    }
    case "figure":
      return <FigureView block={block} layout={layout} topic={topic} />;
    case "table":
      return <TableView block={block} layout={layout} />;
    case "equation":
      return <EquationView block={block} />;
  }
});

const SectionView = memo(function SectionView({
  section,
  chapterTitle,
  chapterRole,
  number,
  level,
  first,
  layout,
}: {
  section: Section;
  first: boolean;
  chapterTitle: string;
  chapterRole: Chapter["role"];
  number: string;
  level: SectionNumber["level"];
  layout: Layout;
}) {
  const { actions } = usePaper();
  const empty = !section.blocks.some(isFilled);
  const hint = empty ? guideFor(section, { title: chapterTitle, role: chapterRole }).ask : "";
  const last = section.blocks.at(-1);
  const needsText = last && last.type !== "paragraph" && last.type !== "list";
  const firstText = section.blocks.find((b) => b.type === "paragraph" || b.type === "list");

  return (
    <section>
      <h4
        // Judul kosong hanya terlihat saat diklik, supaya bab tanpa subbab tetap bersih.
        className={`flex ${level === 2 || layout.boldThird ? "font-bold" : ""} ${first && !section.title.trim() ? "untitled" : ""}`}
        style={{ marginTop: pt(12), marginBottom: pt(6) }}
      >
        {number && (
          <span
            className="shrink-0"
            style={{ width: cm(level === 2 ? Math.max(layout.indent, 1.1) : 1.35) }}
          >
            {number}
          </span>
        )}
        <RichText
          k={section.id}
          value={section.title}
          label="Judul subbab"
          hint="Judul subbab"
          className="min-w-0 grow"
        />
      </h4>
      {section.blocks.map((block) => (
        <BlockView
          key={block.id}
          block={block}
          layout={layout}
          topic={section.title || chapterTitle}
          hint={block.id === firstText?.id ? hint : ""}
        />
      ))}
      {hint && !firstText && <p className="font-sans text-[0.95rem] text-soft">{hint}</p>}
      {needsText && (
        <button
          type="button"
          className="block w-full cursor-text py-1 text-left font-sans text-[0.95rem] text-soft opacity-0 hover:opacity-100 focus-visible:opacity-100"
          style={{ paddingLeft: cm(layout.indent) }}
          onClick={() => actions.run((draft) => insertNew(draft, last.id, "paragraph"), true)}
        >
          Klik untuk menulis di bawahnya
        </button>
      )}
    </section>
  );
});

export function ChapterBody({
  chapter,
  number,
  layout,
}: {
  chapter: Chapter;
  number: string;
  layout: Layout;
}) {
  const numbers = sectionNumbers(chapter, number);
  return chapter.sections.map((section, index) => (
    <SectionView
      key={section.id}
      first={index === 0}
      section={section}
      chapterTitle={chapter.title}
      chapterRole={chapter.role}
      number={numbers[section.id]?.number ?? ""}
      level={numbers[section.id]?.level ?? 2}
      layout={layout}
    />
  ));
}

