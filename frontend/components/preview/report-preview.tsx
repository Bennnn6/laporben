"use client";

import { Fragment, type CSSProperties, type ReactNode } from "react";
import { numericColumns } from "@/lib/table";
import { plain, roman, sentenceSpans, upper, type Labels } from "@/lib/text";
import type { Active, Block, Chapter, Draft, Preview } from "@/lib/types";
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

type Line = [text: string, size?: number, bold?: boolean];

function Lines({ lines }: { lines: Line[] }) {
  return lines
    .filter(([text]) => text)
    .map(([text, size = 12, bold], index) => (
      <p key={index} className={bold ? "font-bold" : ""} style={{ fontSize: pt(size) }}>
        {text}
      </p>
    ));
}

/** Isi sampul disusun server, jadi sama dengan file Word. Kelompok kosong adalah tempat logo. */
function Cover({ draft, preview }: { draft: Draft; preview: Preview | null }) {
  const { logo, title_en: titleEn } = draft.identity;
  return (
    <div
      className="flex flex-col items-center justify-between text-center leading-tight"
      style={{ minHeight: cm(23.7) }}
    >
      {preview?.cover.map((group, index) =>
        group.length === 0 ? (
          logo && (
            // eslint-disable-next-line @next/next/no-img-element -- data URL dari pengguna
            <img
              key={index}
              src={logo}
              alt="Logo kampus"
              className="object-contain"
              style={{ width: cm(3.5), height: cm(3.5) }}
            />
          )
        ) : (
          <div key={index}>
            {group.map(({ text, size, bold }, row) => (
              <p
                key={row}
                className={`${bold ? "font-bold" : ""} ${titleEn && text === upper(titleEn) ? "italic" : ""}`}
                // Judul 16 pt diberi jarak dari nama jenis laporan di atasnya.
                style={{ fontSize: pt(size), marginTop: row && size === 16 ? pt(12) : 0 }}
              >
                {text}
              </p>
            ))}
          </div>
        ),
      )}
    </div>
  );
}

/** Sama dengan Identity.authors di backend/app/schema.py. */
function authorsOf({ author, student_id, members, doc_type }: Draft["identity"]) {
  return [{ name: author, student_id }, ...(doc_type === "ta" ? [] : members)].filter(
    (member) => member.name.trim(),
  );
}

const authorLines = (identity: Draft["identity"]): Line[] =>
  authorsOf(identity).map(({ name, student_id: number }) => [
    number ? `${name} (NIM ${number})` : name,
    12,
    true,
  ]);

type Signer = [role: string, name: string, number: string];

function Signatures({ signers }: { signers: Signer[] }) {
  return (
    <div className="flex justify-evenly">
      {signers.map(([role, name, number]) => (
        <div key={role}>
          <p>{role}</p>
          <p className={name ? "font-bold underline" : ""} style={{ marginTop: "4.5em" }}>
            {name || "(...............................)"}
          </p>
          <p>NIP {number}</p>
        </div>
      ))}
    </div>
  );
}

function ThesisApproval({ identity }: { identity: Draft["identity"] }) {
  return (
    <div className="space-y-[1.5em] text-center leading-tight">
      <Heading>
        LEMBAR PENGESAHAN
        <br />
        TUGAS AKHIR
      </Heading>
      <div>
        <Lines
          lines={[
            [upper(identity.title), 12, true],
            [upper(identity.title_en), 12, true],
          ]}
        />
      </div>
      <div>
        <Lines
          lines={[
            ["Telah disetujui dan disahkan sebagai Tugas Akhir"],
            [identity.study_program],
            [identity.faculty],
            [identity.university],
          ]}
        />
      </div>
      <div>
        <Lines lines={[["Disusun oleh:"], ...authorLines(identity)]} />
      </div>
      <div>
        <Lines
          lines={[
            [`${identity.city || "...................."}, ....................`],
            ["Menyetujui,"],
          ]}
        />
      </div>
      <Signatures
        signers={[
          ["Pembimbing I", identity.supervisor, identity.supervisor_id],
          ["Pembimbing II", identity.supervisor_2, identity.supervisor_2_id],
        ]}
      />
    </div>
  );
}

function Approval({ identity }: { identity: Draft["identity"] }) {
  if (identity.doc_type === "ta") return <ThesisApproval identity={identity} />;
  const internship = identity.doc_type === "magang";
  const signers: Signer[] = [
    [
      internship ? "Pembimbing Akademik" : "Dosen Pengampu",
      identity.supervisor,
      identity.supervisor_id,
    ],
  ];
  if (internship)
    signers.push(["Pembimbing Lapangan", identity.field_supervisor, identity.field_supervisor_id]);
  return (
    <div className="space-y-[1.6em] text-center leading-tight">
      <Heading>LEMBAR PENGESAHAN</Heading>
      <Lines lines={[[upper(identity.title), 14, true]]} />
      {internship && (
        <div>
          <Lines
            lines={[
              [identity.course.toUpperCase(), 12, true],
              [identity.period && `Periode ${identity.period}`],
            ]}
          />
        </div>
      )}
      <div>
        <Lines lines={[["Oleh:"], ...authorLines(identity)]} />
      </div>
      <p>Mengetahui,</p>
      <Signatures signers={signers} />
      {internship && <p style={{ paddingTop: "2em" }}>Tanda tangan dan stempel perusahaan</p>}
    </div>
  );
}

const STATEMENT_SUBJECT: Partial<Record<Draft["identity"]["doc_type"], string>> = {
  ta: "Tugas Akhir",
  makalah: "makalah",
};

function Originality({ identity }: { identity: Draft["identity"] }) {
  const blank = ".".repeat(50);
  const rows = [
    ["Nama", identity.author],
    ["NIM", identity.student_id],
    ["Program Studi", identity.study_program],
    ["Alamat", ""],
    ["No. Telepon", ""],
    ["Email", ""],
  ];
  return (
    <>
      <Heading>LEMBAR PERNYATAAN ORISINALITAS</Heading>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label} className="flex">
            <dt className="shrink-0" style={{ width: cm(3.5) }}>
              {label}
            </dt>
            <dd>: {value || blank}</dd>
          </div>
        ))}
      </dl>
      <p className="text-justify" style={{ textIndent: cm(1), marginTop: pt(18) }}>
        Dengan ini saya menyatakan bahwa {STATEMENT_SUBJECT[identity.doc_type] ?? "laporan"} berikut
        adalah hasil karya sendiri:
      </p>
      <div className="text-center" style={{ marginBlock: pt(12) }}>
        <Lines
          lines={[
            [upper(identity.title), 12, true],
            [upper(identity.title_en), 12, true],
          ]}
        />
      </div>
      <p className="text-justify" style={{ textIndent: cm(1) }}>
        Semua sumber yang saya kutip sudah dicantumkan. Jika kemudian ditemukan pelanggaran
        kejujuran akademik dalam karya ini, saya bersedia menerima sanksi sesuai aturan yang
        berlaku.
      </p>
      <div style={{ marginTop: pt(30), marginLeft: "50%" }}>
        <p>{identity.city || "...................."}, ....................</p>
        <p style={{ marginTop: pt(60) }}>{identity.author}</p>
        <p>{identity.student_id}</p>
      </div>
    </>
  );
}

function Prose({ title, text, labels }: { title: string; text: string; labels: Labels }) {
  return (
    <>
      <Heading>{title}</Heading>
      {text
        .split("\n")
        .filter((line) => line.trim())
        .map((line, index) => (
          <p key={index} className="text-justify" style={{ textIndent: cm(1) }}>
            <Inline text={line} labels={labels} />
          </p>
        ))}
    </>
  );
}

function Listing({ title, rows }: { title: string; rows: string[] }) {
  return (
    <>
      <Heading>{title}</Heading>
      <ul className="leading-snug">
        {rows.map((row, index) => (
          <li key={index} className="flex gap-1">
            <span>{row}</span>
            <span aria-hidden className="mb-[0.3em] grow border-b-2 border-dotted border-black/60" />
          </li>
        ))}
      </ul>
    </>
  );
}

/** Urutannya sama dengan backend/app/docx_engine/front.py. */
function frontPages(draft: Draft, labels: Labels): { key: string; content: ReactNode }[] {
  const { front_matter: front, identity } = draft;
  const pages: { key: string; content: ReactNode }[] = [];
  const isGroup = authorsOf(identity).length > 1;
  if (front.approval) pages.push({ key: "pengesahan", content: <Approval identity={identity} /> });
  if (front.originality)
    pages.push({ key: "orisinalitas", content: <Originality identity={identity} /> });
  if (front.abstract.trim())
    pages.push({
      key: "abstrak",
      content: <Prose title="ABSTRAK" text={front.abstract} labels={labels} />,
    });
  if (front.abstract_en.trim())
    pages.push({
      key: "abstract",
      content: <Prose title="ABSTRACT" text={front.abstract_en} labels={labels} />,
    });
  if (front.preface.trim())
    pages.push({
      key: "pengantar",
      content: (
        <>
          <Prose title="KATA PENGANTAR" text={front.preface} labels={labels} />
          <p className="text-right" style={{ marginTop: pt(24) }}>
            {isGroup ? "Tim Penulis" : "Penulis"}
          </p>
          {!isGroup && (
            <p className="text-right" style={{ marginTop: pt(42) }}>
              {identity.author}
            </p>
          )}
        </>
      ),
    });
  pages.push({ key: "isi", content: <Contents draft={draft} /> });

  const blocks = draft.chapters.flatMap((chapter) => chapter.sections.flatMap((s) => s.blocks));
  for (const [wanted, type, title] of [
    [front.list_of_figures, "figure", "DAFTAR GAMBAR"],
    [front.list_of_tables, "table", "DAFTAR TABEL"],
  ] as const) {
    const rows = blocks.flatMap((block) =>
      block.type === type
        ? [`${labels.assets[block.id] ?? ""} ${plain(block.caption, labels)}`]
        : [],
    );
    if (wanted && rows.length) pages.push({ key: type, content: <Listing title={title} rows={rows} /> });
  }
  return pages;
}

function Contents({ draft }: { draft: Draft }) {
  const { front_matter: front } = draft;
  const numbered = draft.format.chapter_style === "angka";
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
        {front.approval && line("LEMBAR PENGESAHAN", 1, "pengesahan")}
        {front.originality && line("LEMBAR PERNYATAAN ORISINALITAS", 1, "orisinalitas")}
        {front.abstract.trim() && line("ABSTRAK", 1, "abstrak")}
        {front.abstract_en.trim() && line("ABSTRACT", 1, "abstract")}
        {front.preface.trim() && line("KATA PENGANTAR", 1, "pengantar")}
        {draft.chapters.map((chapter, index) => (
          <Fragment key={chapter.id}>
            {line(
              numbered
                ? `${index + 1}. ${chapter.title}`
                : `BAB ${roman(index + 1)} ${upper(chapter.title)}`,
              1,
              chapter.id,
            )}
            {chapter.sections
              .filter((section) => section.title)
              .map((section, n) => line(`${index + 1}.${n + 1} ${section.title}`, 2, section.id))}
          </Fragment>
        ))}
        {draft.references.length > 0 && line(numbered ? "Daftar Pustaka" : "DAFTAR PUSTAKA", 1, "pustaka")}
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

function NumberedHeading({ number, children }: { number?: number; children: ReactNode }) {
  return (
    <h3 className="flex font-bold" style={{ marginTop: pt(12), marginBottom: pt(6) }}>
      {number && (
        <span className="shrink-0" style={{ width: cm(1) }}>
          {number}.
        </span>
      )}
      {children}
    </h3>
  );
}

type Shared = { labels: Labels; active: Active; onPick: Props["onPick"] };

function ChapterBody({ chapter, number, ...shared }: { chapter: Chapter; number: number } & Shared) {
  const titled = chapter.sections.filter((section) => section.title);
  return chapter.sections.map((section) => (
    <section key={section.id}>
      {section.title && (
        <h4 className="flex font-bold" style={{ marginTop: pt(12), marginBottom: pt(6) }}>
          <span className="shrink-0" style={{ width: cm(1) }}>
            {number}.{titled.indexOf(section) + 1}
          </span>
          {section.title}
        </h4>
      )}
      {section.blocks.map((block) => (
        <BlockView key={block.id} block={block} {...shared} />
      ))}
    </section>
  ));
}

function Bibliography({ draft, preview }: { draft: Draft; preview: Preview }) {
  const style = draft.format.citation_style;
  return (
    <ul style={{ lineHeight: 1.15 }}>
      {preview.bibliography.map((entry) => (
        <li key={entry.key} className="flex break-words" style={{ marginBottom: pt(8) }}>
          {style === "ieee" && (
            <span className="shrink-0" style={{ width: cm(1) }}>
              {preview.citations[entry.key]}
            </span>
          )}
          <span
            className="min-w-0"
            style={style === "apa" ? { paddingLeft: cm(1), textIndent: cm(-1) } : undefined}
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
  );
}

/** Satu lembar per bab, atau satu lembar panjang untuk bab yang bersambung. */
export function ReportPreview({ draft, preview, active, showMargins, onPick }: Props) {
  const labels: Labels = {
    assets: preview?.assets ?? {},
    citations: preview?.citations ?? {},
  };
  const page = { draft, showMargins };
  const shared = { labels, active, onPick };
  const cited = preview && preview.bibliography.length > 0;
  return (
    <div className="space-y-5">
      <Page {...page}>
        <Cover draft={draft} preview={preview} />
      </Page>
      {frontPages(draft, labels).map(({ key, content }, index) => (
        <Page key={key} {...page} number={roman(index + 1).toLowerCase()}>
          {content}
        </Page>
      ))}
      {draft.format.chapter_style === "angka" ? (
        <Page {...page}>
          {draft.chapters.map((chapter, index) => (
            <Fragment key={chapter.id}>
              <NumberedHeading number={index + 1}>{chapter.title}</NumberedHeading>
              <ChapterBody chapter={chapter} number={index + 1} {...shared} />
            </Fragment>
          ))}
          {cited && (
            <>
              <NumberedHeading>Daftar Pustaka</NumberedHeading>
              <Bibliography draft={draft} preview={preview} />
            </>
          )}
        </Page>
      ) : (
        <>
          {draft.chapters.map((chapter, index) => (
            <Page key={chapter.id} {...page}>
              <Heading>
                BAB {roman(index + 1)}
                <br />
                {upper(chapter.title)}
              </Heading>
              <ChapterBody chapter={chapter} number={index + 1} {...shared} />
            </Page>
          ))}
          {cited && (
            <Page {...page}>
              <Heading>DAFTAR PUSTAKA</Heading>
              <Bibliography draft={draft} preview={preview} />
            </Page>
          )}
        </>
      )}
    </div>
  );
}
