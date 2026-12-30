"use client";

import type { CSSProperties } from "react";
import { numericColumns } from "@/lib/table";
import { plain, type Labels } from "@/lib/text";
import type { Active, Block, Draft, Preview, Slide, SlideColumn } from "@/lib/types";

const inch = (size: number) => `calc(var(--in) * ${size})`;
const pt = (size: number) => `calc(var(--pt) * ${size})`;
const box = (left: number, top: number, width: number, height: number): CSSProperties => ({
  position: "absolute",
  left: inch(left),
  top: inch(top),
  width: inch(width),
  height: inch(height),
});

/** Sama dengan fitting_size di backend/app/pptx_engine. */
function fittingSize(texts: string[], width: number, height: number, largest: number, smallest = 14) {
  for (let size = largest; size > smallest; size -= 1) {
    const perLine = Math.max(1, Math.floor(((width - 0.3) * 72) / (size * 0.5)));
    const total = texts.reduce(
      (sum, text) => sum + Math.max(1, Math.ceil(text.length / perLine)) * size * 1.2 + 10,
      0,
    );
    if (total <= height * 72) return size;
  }
  return smallest;
}

type Pick = (blockId: string, sentence: number) => void;

function Points({
  column,
  area,
  largest,
  active,
  onPick,
}: {
  column: SlideColumn;
  area: [number, number, number, number];
  largest: number;
  active: Active;
  onPick: Pick;
}) {
  const [, , width, height] = area;
  const size = fittingSize(
    column.points.map((point) => point.text),
    width,
    height,
    largest,
  );
  const List = column.start ? "ol" : "ul";
  return (
    <List
      start={column.start ?? undefined}
      className={`marker:text-cover ${column.start ? "list-decimal" : "list-disc"}`}
      style={{ ...box(...area), fontSize: pt(size), lineHeight: 1.2, paddingLeft: inch(0.36) }}
    >
      {column.points.map((point, index) => {
        const source =
          point.block_id != null && point.sentence != null
            ? { blockId: point.block_id, sentence: point.sentence }
            : null;
        const marked =
          source && active?.blockId === source.blockId && active.sentence === source.sentence;
        return (
          <li key={index} style={{ marginTop: index ? pt(10) : 0 }}>
            <span
              data-active={marked || undefined}
              className={marked ? "marker" : source ? "cursor-pointer hover:bg-marker/35" : ""}
              onClick={source ? () => onPick(source.blockId, source.sentence) : undefined}
            >
              {point.text}
            </span>
          </li>
        );
      })}
    </List>
  );
}

function Asset({ block, labels }: { block: Block; labels: Labels }) {
  if (block.type === "figure" && block.image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- data URL dari pengguna
      <img src={block.image} alt="" className="max-h-full max-w-full object-contain" />
    );
  }
  if (block.type !== "table") return null;
  const rows = block.rows.slice(0, 8);
  const size = Math.min(18, 260 / (rows.length + 1));
  const numeric = numericColumns(rows);
  const align = (column: number) => (numeric[column] ? "text-center" : "");
  return (
    <table className="border-collapse text-left" style={{ fontSize: pt(size), lineHeight: 1.2 }}>
      <thead>
        <tr className="bg-cover text-white">
          {block.headers.slice(0, 6).map((cell, index) => (
            <th key={index} className={align(index)} style={{ padding: `${pt(5)} ${pt(9)}` }}>
              {plain(cell, labels)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, r) => (
          <tr key={r} className={r % 2 ? "bg-[#e7e9ee]" : "bg-[#cccfdb]"}>
            {row.slice(0, 6).map((cell, c) => (
              <td key={c} className={align(c)} style={{ padding: `${pt(5)} ${pt(9)}` }}>
                {plain(cell, labels)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SlideView({
  slide,
  number,
  draft,
  labels,
  active,
  onPick,
}: {
  slide: Slide;
  number: number;
  draft: Draft;
  labels: Labels;
  active: Active;
  onPick: Pick;
}) {
  const { identity } = draft;
  if (slide.kind === "title" || slide.kind === "closing") {
    const size = fittingSize([slide.title], 10.6, 2.2, 44, 24);
    return (
      <div className="slide-page bg-cover text-white">
        {slide.kind === "title" && identity.logo && (
          // eslint-disable-next-line @next/next/no-img-element -- data URL dari pengguna
          <img
            src={identity.logo}
            alt=""
            className="bg-white object-contain"
            style={{ ...box(0.8, 0.7, 1.3, 1.3), padding: inch(0.15) }}
          />
        )}
        <p
          className="flex items-end font-bold"
          style={{ ...box(0.8, 2.1, 10.6, 2.2), fontSize: pt(size), lineHeight: 1.15 }}
        >
          {slide.title}
        </p>
        <div style={{ ...box(0.8, 4.65, 10.6, 1.9), fontSize: pt(20), lineHeight: 1.2 }}>
          <p className={slide.kind === "title" ? "font-bold" : ""}>
            {[identity.author, identity.student_id].filter(Boolean).join(" / ")}
          </p>
          {slide.kind === "title" && (
            <>
              <p>{identity.study_program}</p>
              <p>{[identity.faculty, identity.university].filter(Boolean).join(", ")}</p>
              <p>{identity.year}</p>
            </>
          )}
        </div>
      </div>
    );
  }

  const asset =
    slide.asset_id &&
    draft.chapters
      .flatMap((chapter) => chapter.sections.flatMap((section) => section.blocks))
      .find((block) => block.id === slide.asset_id);
  const hasPoints = slide.columns.length > 0;
  return (
    <div className="slide-page bg-white">
      <p
        className="flex items-center font-bold text-cover"
        style={{
          ...box(0.8, 0.55, 11.73, 0.95),
          fontSize: pt(fittingSize([slide.title], 11.73, 0.95, 34, 20)),
          lineHeight: 1.1,
        }}
      >
        {slide.title}
      </p>
      {slide.kind === "points" && (
        <Points
          column={slide.columns[0]}
          area={[0.8, 1.8, 11.73, 4.8]}
          largest={24}
          active={active}
          onPick={onPick}
        />
      )}
      {slide.kind === "columns" &&
        slide.columns.map((column, index) => (
          <div key={index}>
            <p
              className="font-bold"
              style={{ ...box(0.8 + index * 6.215, 1.8, 5.5, 0.5), fontSize: pt(22), lineHeight: 1.2 }}
            >
              {column.heading}
            </p>
            <Points
              column={column}
              area={[0.8 + index * 6.215, 2.4, 5.5, 4.2]}
              largest={20}
              active={active}
              onPick={onPick}
            />
          </div>
        ))}
      {slide.kind === "asset" && (
        <>
          <div
            data-active={active?.blockId === slide.asset_id || undefined}
            className="flex flex-col"
            style={{ ...box(0.8, 1.8, hasPoints ? 7.33 : 11.73, 4.8), gap: inch(0.1) }}
          >
            <div className="flex min-h-0 shrink items-start">
              {asset && <Asset block={asset} labels={labels} />}
            </div>
            <p className="shrink-0 text-soft" style={{ fontSize: pt(14), lineHeight: 1.2 }}>
              {slide.caption}
            </p>
          </div>
          {hasPoints && (
            <Points
              column={slide.columns[0]}
              area={[8.633, 1.8, 3.9, 4.8]}
              largest={20}
              active={active}
              onPick={onPick}
            />
          )}
        </>
      )}
      <p
        className="truncate text-soft"
        style={{ ...box(0.8, 6.88, 9, 0.3), fontSize: pt(12), lineHeight: 1.3 }}
      >
        {identity.title}
      </p>
      <p
        className="text-right text-soft"
        style={{ ...box(11.033, 6.88, 1.5, 0.3), fontSize: pt(12), lineHeight: 1.3 }}
      >
        {number}
      </p>
    </div>
  );
}

export function SlidePreview({
  draft,
  preview,
  active,
  onPick,
}: {
  draft: Draft;
  preview: Preview | null;
  active: Active;
  onPick: Pick;
}) {
  if (!preview) return <p className="py-6 text-soft">Menyusun slide…</p>;
  const labels = { assets: preview.assets, citations: preview.citations };
  return (
    <ol className="space-y-4">
      {preview.slides.map((slide, index) => (
        <li key={index}>
          <div className="sheet">
            <SlideView
              slide={slide}
              number={index + 1}
              draft={draft}
              labels={labels}
              active={active}
              onPick={onPick}
            />
          </div>
          <details className="mt-1 text-sm">
            <summary className="py-1 text-soft">Catatan pembicara slide {index + 1}</summary>
            <p className="rounded-md bg-paper p-3 whitespace-pre-line">{slide.notes}</p>
          </details>
        </li>
      ))}
    </ol>
  );
}
