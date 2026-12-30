"use client";

import { Fragment, type CSSProperties, type ReactNode } from "react";
import { DOC_TYPES } from "@/lib/draft";
import { numericColumns } from "@/lib/table";
import { roman, sentenceSpans, upper, type Labels } from "@/lib/text";
import type { Active, Block, Draft, Preview } from "@/lib/types";
import { Inline } from "./inline";

const FONTS = {
  times: { family: 'Tinos, "Times New Roman", serif', size: 12 },
  arial: { family: "Arimo, Arial, sans-serif", size: 11 },
};

const pt = (size: number) => `calc(var(--pt) * ${size})`;
const cm = (size: number) => `calc(var(--cm) * ${size})`;

type Props = {
  draft: Draft;
  preview: Preview | null;
  active: Active;
  showMargins: boolean;
  onPick: (blockId: string, sentence: number) => void;
};

function Page({
  draft,
  showMargins,
  number,
  children,
  className = "",
}: {
  draft: Draft;
  showMargins: boolean;
  number?: string;
  children: ReactNode;
  className?: string;
}) {
  const left = Number(draft.format.margin[0]);
  const font = FONTS[draft.format.font];
  const style: CSSProperties = {
    paddingLeft: cm(left),
    paddingRight: cm(3),
    paddingTop: cm(3),
    paddingBottom: cm(3),
    fontFamily: font.family,
    fontSize: pt(font.size),
    lineHeight: draft.format.spacing * 1.15,
  };
  return (
    <div className="sheet">
      <div className={`sheet-page sheet-body ${className}`} style={style}>
        {children}
        {showMargins && (
          <div
            aria-hidden
            className="margin-guide pointer-events-none absolute border border-dashed border-cover/60"
            style={{ top: cm(3), right: cm(3), bottom: cm(3), left: cm(left) }}
          >
            <span
              className="absolute top-1/3 right-full bg-cover px-1 whitespace-nowrap text-white"
              style={{ fontSize: cm(0.55), fontFamily: "var(--font-sans)", marginRight: cm(0.4) }}
            >
              {left} cm
            </span>
          </div>
        )}
        {number && (
          <span
            className="absolute inset-x-0 text-center"
            style={{ bottom: cm(1.4), paddingLeft: cm(left - 3) }}
          >
            {number}
          </span>
        )}
      </div>
    </div>
  );
}

function Cover({ draft }: { draft: Draft }) {
  const { identity } = draft;
  const purpose =
    identity.course &&
    (identity.doc_type === "magang"
      ? `Dilaksanakan di ${identity.course}`
      : `Disusun untuk memenuhi tugas mata kuliah ${identity.course}`);
  return (
    <div
      className="flex flex-col items-center justify-between text-center leading-tight"
      style={{ minHeight: cm(23.7) }}
    >
      <div className="font-bold">
        <p style={{ fontSize: pt(14), marginBottom: pt(12) }}>
          {upper(DOC_TYPES[identity.doc_type])}
        </p>
        <p style={{ fontSize: pt(16) }}>{upper(identity.title) || "JUDUL"}</p>
      </div>
      {purpose && <p>{purpose}</p>}
      {identity.logo && (
        // eslint-disable-next-line @next/next/no-img-element -- data URL dari pengguna
        <img
          src={identity.logo}
          alt="Logo kampus"
          className="object-contain"
          style={{ width: cm(4), height: cm(4) }}
        />
      )}
      <div>
        <p>Disusun oleh:</p>
        <p className="font-bold">{identity.author || "Nama"}</p>
        <p className="font-bold">{identity.student_id}</p>
      </div>
      {identity.supervisor && (
        <div>
          <p>{identity.doc_type === "magang" ? "Dosen Pembimbing:" : "Dosen Pengampu:"}</p>
          <p className="font-bold">{identity.supervisor}</p>
        </div>
      )}
      <div className="font-bold" style={{ fontSize: pt(14) }}>
        <p>{identity.study_program.toUpperCase()}</p>
        <p>{identity.faculty.toUpperCase()}</p>
        <p>{identity.university.toUpperCase()}</p>
        <p>{identity.year}</p>
      </div>
    </div>
  );
}

function Contents({ draft }: { draft: Draft }) {
  const line = (text: string, level: number, key: string) => (
    <li
      key={key}
      className={`flex gap-1 ${level === 1 ? "font-bold" : ""}`}
      style={{ paddingLeft: cm(level === 1 ? 0 : 0.75), marginTop: level === 1 ? pt(6) : 0 }}
    >
      <span>{text}</span>
      <span aria-hidden className="mb-[0.3em] grow border-b-2 border-dotted border-black/60" />
    </li>
  );
  return (
    <>
      <Heading>DAFTAR ISI</Heading>
      <ul className="leading-snug">
        {draft.chapters.map((chapter, index) => (
          <Fragment key={chapter.id}>
            {line(`BAB ${roman(index + 1)} ${upper(chapter.title)}`, 1, chapter.id)}
            {chapter.sections
              .filter((section) => section.title)
              .map((section, n) => line(`${index + 1}.${n + 1} ${section.title}`, 2, section.id))}
          </Fragment>
        ))}
        {draft.references.length > 0 && line("DAFTAR PUSTAKA", 1, "pustaka")}
      </ul>
    </>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return (
    <h3 className="text-center font-bold" style={{ fontSize: pt(14), marginBottom: pt(18) }}>
      {children}
    </h3>
  );
}

function Sentence({
  blockId,
  index,
  active,
  onPick,
  children,
}: {
  blockId: string;
  index: number;
  active: Active;
  onPick: Props["onPick"];
  children: ReactNode;
}) {
  const marked = active?.blockId === blockId && active.sentence === index;
  return (
    <span
      data-active={marked || undefined}
      className={marked ? "marker" : "cursor-text hover:bg-marker/35"}
      onClick={() => onPick(blockId, index)}
    >
      {children}
    </span>
  );
}

function BlockView({
  block,
  labels,
  active,
  onPick,
}: {
  block: Block;
  labels: Labels;
  active: Active;
  onPick: Props["onPick"];
}) {
  if (block.type === "paragraph") {
    const spans = sentenceSpans(block.text).map((span, index) => ({ ...span, index }));
    return block.text.split("\n").map((_, row) => {
      const inside = spans.filter((span) => span.line === row);
      if (!inside.length) return null;
      return (
        <p key={row} className="text-justify hyphens-none" style={{ textIndent: cm(1) }}>
          {inside.map((span) => (
            <Fragment key={span.index}>
              <Sentence blockId={block.id} index={span.index} active={active} onPick={onPick}>
                <Inline text={block.text.slice(span.start, span.end)} labels={labels} />
              </Sentence>{" "}
            </Fragment>
          ))}
        </p>
      );
    });
  }
  if (block.type === "list") {
    const List = block.ordered ? "ol" : "ul";
    return (
      <List
        className={`text-justify ${block.ordered ? "list-decimal" : "list-disc"}`}
        style={{ paddingLeft: cm(1) }}
      >
        {block.items.map((item, index) =>
          item.trim() ? (
            <li key={index}>
              <Sentence blockId={block.id} index={index} active={active} onPick={onPick}>
                <Inline text={item} labels={labels} />
              </Sentence>
            </li>
          ) : null,
        )}
      </List>
    );
  }

  const label = labels.assets[block.id] ?? "";
  const caption = (
    <figcaption
      className="text-center"
      style={{ fontSize: "0.92em", lineHeight: 1.2, marginBlock: pt(6) }}
    >
      <b>{label}</b> <Inline text={block.caption} labels={labels} />
    </figcaption>
  );
  const isActive = active?.blockId === block.id;
  if (block.type === "figure") {
    return (
      <figure data-active={isActive || undefined} style={{ marginBlock: pt(12) }}>
        {block.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- data URL dari pengguna
          <img
            src={block.image}
            alt={block.caption}
            className="mx-auto object-contain"
            style={{ maxHeight: cm(12) }}
          />
        ) : (
          <p className="text-center italic">[Gambar belum diunggah]</p>
        )}
        {caption}
      </figure>
    );
  }
  const numeric = numericColumns(block.rows);
  return (
    <figure data-active={isActive || undefined} style={{ marginBlock: pt(12) }}>
      {caption}
      <table
        className="mx-auto border-collapse"
        style={{ fontSize: "0.92em", lineHeight: 1.25 }}
      >
        <thead>
          <tr>
            {block.headers.map((cell, index) => (
              <th
                key={index}
                className="border border-black bg-[#e8ecf3]"
                style={{ padding: `${pt(2)} ${pt(6)}` }}
              >
                <Inline text={cell} labels={labels} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td
                  key={c}
                  className={`border border-black ${numeric[c] ? "text-center" : ""}`}
                  style={{ padding: `${pt(2)} ${pt(6)}` }}
                >
                  <Inline text={cell} labels={labels} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Satu lembar per bab. Pemisahan halaman yang sebenarnya diatur Word. */
export function ReportPreview({ draft, preview, active, showMargins, onPick }: Props) {
  const labels: Labels = {
    assets: preview?.assets ?? {},
    citations: preview?.citations ?? {},
  };
  const page = { draft, showMargins };
  return (
    <div className="space-y-5">
      <Page {...page}>
        <Cover draft={draft} />
      </Page>
      <Page {...page} number="i">
        <Contents draft={draft} />
      </Page>
      {draft.chapters.map((chapter, index) => {
        const titled = chapter.sections.filter((section) => section.title);
        return (
          <Page key={chapter.id} {...page}>
            <Heading>
              BAB {roman(index + 1)}
              <br />
              {upper(chapter.title)}
            </Heading>
            {chapter.sections.map((section) => (
              <section key={section.id}>
                {section.title && (
                  <h4 className="flex font-bold" style={{ marginTop: pt(12), marginBottom: pt(6) }}>
                    <span className="shrink-0" style={{ width: cm(1) }}>
                      {index + 1}.{titled.indexOf(section) + 1}
                    </span>
                    {section.title}
                  </h4>
                )}
                {section.blocks.map((block) => (
                  <BlockView
                    key={block.id}
                    block={block}
                    labels={labels}
                    active={active}
                    onPick={onPick}
                  />
                ))}
              </section>
            ))}
          </Page>
        );
      })}
      {preview && preview.bibliography.length > 0 && (
        <Page {...page}>
          <Heading>DAFTAR PUSTAKA</Heading>
          <ul style={{ lineHeight: 1.15 }}>
            {preview.bibliography.map((entry) => (
              <li
                key={entry.key}
                className="flex break-words"
                style={{ marginBottom: pt(8) }}
              >
                {draft.format.citation_style === "ieee" && (
                  <span className="shrink-0" style={{ width: cm(1) }}>
                    {preview.citations[entry.key]}
                  </span>
                )}
                <span
                  className="min-w-0"
                  style={
                    draft.format.citation_style === "apa"
                      ? { paddingLeft: cm(1), textIndent: cm(-1) }
                      : undefined
                  }
                >
                  {entry.runs.map((run, index) =>
                    run.italic ? (
                      <em key={index}>{run.text}</em>
                    ) : (
                      <Fragment key={index}>{run.text}</Fragment>
                    ),
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Page>
      )}
    </div>
  );
}
