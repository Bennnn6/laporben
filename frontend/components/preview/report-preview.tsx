"use client";

import { Fragment, type CSSProperties, type ReactNode } from "react";
import { isCoursework } from "@/lib/draft";
import { chapterHeading, sectionNumbers } from "@/lib/headings";
import { CAPSTONE_DOCS } from "@/lib/templates";
import { numericColumns } from "@/lib/table";
import { plain, roman, sentenceSpans, upper, type Labels } from "@/lib/text";
import type { Active, Block, Chapter, Draft, Preview } from "@/lib/types";
import { Formula } from "./formula";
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
  opening = false,
  plainFooter = false,
  children,
  className = "",
}: {
  draft: Draft;
  showMargins: boolean;
  number?: string;
  /** Halaman berjudul bab memakai nomor di bawah walau pilihannya kanan atas. */
  opening?: boolean;
  plainFooter?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const [left, right = left] = draft.format.margin.split("-").map(Number);
  const footer = plainFooter ? null : draft.identity.footer_image;
  const isTopRight = draft.format.page_number === "kanan_atas" && !opening;
  const font = FONTS[draft.format.font];
  const style: CSSProperties = {
    paddingLeft: cm(left),
    paddingRight: cm(right),
    paddingTop: cm(right),
    paddingBottom: cm(footer ? Math.max(right, 4) : right),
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
            style={{ top: cm(right), right: cm(right), bottom: cm(right), left: cm(left) }}
          >
            <span
              className="absolute top-1/3 right-full bg-cover px-1 whitespace-nowrap text-white"
              style={{ fontSize: cm(0.55), fontFamily: "var(--font-sans)", marginRight: cm(0.4) }}
            >
              {left} cm
            </span>
          </div>
        )}
        {footer && (
          // eslint-disable-next-line @next/next/no-img-element -- data URL dari pengguna
          <img src={footer} alt="" className="absolute inset-x-0 bottom-0 w-full" />
        )}
        {number && (
          <span
            className={`absolute ${isTopRight ? "" : "inset-x-0 text-center"}`}
            style={
              isTopRight
                ? { top: cm(1.3), right: cm(right) }
                : { bottom: cm(footer ? 3 : 1.4), paddingLeft: cm(left - right) }
            }
          >
            {number}
          </span>
        )}
      </div>
    </div>
  );
}

type Layout = { indent: number; table: number; boldThird: boolean; boldCaption: boolean };
/** Sama dengan setup_styles di backend/app/docx_engine/styles.py. */
const BOOK: Layout = { indent: 1, table: 11, boldThird: false, boldCaption: false };
const COURSEWORK: Layout = { indent: 1.27, table: 10, boldThird: true, boldCaption: false };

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

const NO_LABELS: Labels = { assets: {}, citations: {} };

/** Isi sampul disusun server, jadi sama dengan file Word. Kelompok kosong adalah tempat logo. */
function Cover({ draft, preview }: { draft: Draft; preview: Preview | null }) {
  const { logo } = draft.identity;
  return (
    <div
      className="flex flex-col items-center text-center leading-tight"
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
              style={{ maxWidth: cm(9), height: cm(5), margin: "auto 0" }}
            />
          )
        ) : (
          <div
            key={index}
            // Sampul mengisi halaman penuh: blok pertama di atas, blok terakhir di bawah.
            style={{
              marginTop: index === 0 ? 0 : "auto",
              marginBottom: index === 0 || index === preview.cover.length - 1 ? 0 : "auto",
            }}
          >
            {group.map(({ text, size, bold, italic, apart }, row) => {
              if (!text.includes("\t")) {
                return (
                  <p
                    key={row}
                    className={`${bold ? "font-bold" : ""} ${italic ? "italic" : ""}`}
                    // Judul diberi jarak dari nama jenis laporan di atasnya.
                    style={{
                      fontSize: pt(size),
                      marginTop: row && apart ? pt(12) : 0,
                    }}
                  >
                    <Inline text={text} labels={NO_LABELS} />
                  </p>
                );
              }
              // Nama dan NIM kelompok jadi satu kisi supaya kolomnya rata.
              if (group[row - 1]?.text.includes("\t")) return null;
              const members = group.filter((line) => line.text.includes("\t"));
              return (
                <div
                  key={row}
                  className={`mx-auto grid w-max max-w-full grid-cols-[auto_auto] gap-x-[1.8em] text-left ${bold ? "font-bold" : ""}`}
                  style={{ fontSize: pt(size) }}
                >
                  {members.flatMap((line, person) =>
                    line.text
                      .split("\t")
                      .map((cell, part) => <span key={`${person}-${part}`}>{cell}</span>),
                  )}
                </div>
              );
            })}
          </div>
        ),
      )}
    </div>
  );
}

/** Sama dengan Identity.authors di backend/app/schema.py. */
function authorsOf({ author, student_id, members, doc_type }: Draft["identity"]) {
  return [{ name: author, student_id }, ...(doc_type === "ta" ? [] : members)].filter((member) =>
    member.name.trim(),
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

const dots = "....................";

/** Lembar pengesahan buku TA dan buku Capstone. */
function BookApproval({ identity }: { identity: Draft["identity"] }) {
  const thesis = identity.doc_type === "ta";
  return (
    <div className="space-y-[1.5em] text-center leading-tight">
      <Heading>
        LEMBAR PENGESAHAN
        <br />
        {thesis ? "TUGAS AKHIR" : "BUKU CAPSTONE DESIGN"}
      </Heading>
      <Lines lines={[[upper(plain(identity.title, NO_LABELS)), 14, true]]} />
      {identity.title_en && <p className="font-bold italic">({upper(identity.title_en)})</p>}
      <div>
        <Lines
          lines={[
            [
              `Telah disetujui dan disahkan sebagai ${thesis ? "Buku Tugas Akhir" : "bagian dari Capstone Design"}`,
              12,
              true,
            ],
            [identity.study_program && `Program Studi ${identity.study_program}`, 12, true],
            [identity.faculty, 12, true],
            [identity.university, 12, true],
          ]}
        />
      </div>
      <div>
        <Lines lines={[["Disusun oleh:", 12, true], ...authorLines(identity)]} />
      </div>
      <div>
        <Lines lines={[[`${identity.city || dots}, ${dots}`], ["Menyetujui,"]]} />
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

const CELL = "border border-black px-[0.4em] py-[0.15em] align-top";

function DocumentApproval({ draft }: { draft: Draft }) {
  const { identity, front_matter: front } = draft;
  const doc = identity.capstone_doc;
  const revisions = front.revisions.filter((revision) => revision.version.trim());
  const details = [
    ["Judul Capstone Design", plain(identity.title, NO_LABELS)],
    ["Jenis Dokumen", CAPSTONE_DOCS.find(([id]) => id === doc)?.[1].replace(`${doc}: `, "")],
    ["Nomor Dokumen", `FTE-${doc}`],
    ["Nomor Revisi", revisions.at(-1)?.version ?? "...."],
    ["Tanggal Pengesahan", identity.approved_on || dots],
    ["Fakultas", identity.faculty],
    ["Program Studi", identity.study_program],
    ["Jumlah Halaman", "diisi Word"],
  ];
  const people = [
    ...authorsOf(identity).map((member) => ({
      lines: [`Nama: ${member.name}`, `NIM: ${member.student_id}`],
      role: "Mahasiswa",
    })),
    ...[identity.supervisor, identity.supervisor_2].map((name, index) => ({
      lines: [`Nama: ${name}`, `Tanggal: ${dots}`],
      role: `Pembimbing ${index + 1}`,
    })),
  ];
  const students = people.length - 2;
  return (
    <div className="leading-tight">
      <Heading>Lembar Pengesahan Dokumen</Heading>
      <dl style={{ marginBottom: pt(14) }}>
        {details.map(([label, value]) => (
          <div key={label} className="flex" style={{ marginBottom: pt(4) }}>
            <dt className="shrink-0" style={{ width: cm(5.2) }}>
              {label}
            </dt>
            <dd className="flex gap-[0.6em]">
              <span>:</span>
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <table className="w-full table-fixed border-collapse" style={{ fontSize: pt(10) }}>
        <tbody>
          <tr>
            <td colSpan={5} className={CELL}>
              Data Pemeriksaan dan Persetujuan
            </td>
          </tr>
          {people.map(({ lines, role }, index) => (
            <tr key={index} style={{ height: cm(Math.min(2.1, 13 / people.length)) }}>
              {index === 0 && (
                <td rowSpan={students} className={CELL}>
                  Ditulis Oleh
                </td>
              )}
              {index === students && (
                <td rowSpan={2} className={CELL}>
                  Disetujui Oleh
                </td>
              )}
              <td colSpan={2} className={CELL}>
                {lines.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </td>
              <td colSpan={2} className={CELL}>
                <p>Jabatan: {role}</p>
                <p>Tanda Tangan:</p>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RevisionTimeline({ revisions }: { revisions: Draft["front_matter"]["revisions"] }) {
  const rows = revisions.map((revision) => [
    [revision.version, revision.date].filter(Boolean).join(", "),
    revision.note,
    revision.fix,
    revision.pages,
  ]);
  while (rows.length < 4) rows.push(["", "", "", ""]);
  return (
    <>
      <Heading>Timeline Revisi Dokumen</Heading>
      <table className="w-full border-collapse leading-tight" style={{ fontSize: pt(11) }}>
        <thead>
          <tr>
            {["Versi, Tanggal", "Revisi", "Perbaikan yang dilakukan", "Halaman Revisi"].map(
              (name) => (
                <th key={name} className={CELL}>
                  {name}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} style={{ height: pt(18) }}>
              {row.map((cell, column) => (
                <td key={column} className={CELL}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Approval({ identity }: { identity: Draft["identity"] }) {
  if (["ta", "capstone"].includes(identity.doc_type)) return <BookApproval identity={identity} />;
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
      <Lines lines={[[upper(plain(identity.title, NO_LABELS)), 14, true]]} />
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
  capstone: "buku Capstone Design",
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
            [upper(plain(identity.title, NO_LABELS)), 12, true],
            [identity.title_en && `(${upper(identity.title_en)})`, 12, true],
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

function Prose({
  title,
  text,
  labels,
  keywords,
}: {
  title: string;
  text: string;
  labels: Labels;
  keywords?: [label: string, words: string];
}) {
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
      {keywords?.[1].trim() && (
        <p style={{ marginTop: pt(12) }}>
          <b>{keywords[0]}:</b> <i>{keywords[1]}</i>
        </p>
      )}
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
            <span
              aria-hidden
              className="mb-[0.3em] grow border-b-2 border-dotted border-black/60"
            />
          </li>
        ))}
      </ul>
    </>
  );
}

const isCapstoneDocument = ({ doc_type, capstone_doc }: Draft["identity"]) =>
  doc_type === "capstone" && capstone_doc !== "buku";

/** Urutannya sama dengan backend/app/docx_engine/front.py. */
function frontPages(draft: Draft, labels: Labels): { key: string; content: ReactNode }[] {
  const { front_matter: front, identity } = draft;
  const pages: { key: string; content: ReactNode }[] = [];
  const isGroup = authorsOf(identity).length > 1;
  if (front.approval && isCapstoneDocument(identity)) {
    pages.push({ key: "pengesahan", content: <DocumentApproval draft={draft} /> });
    pages.push({ key: "revisi", content: <RevisionTimeline revisions={front.revisions} /> });
  } else if (front.approval) {
    pages.push({ key: "pengesahan", content: <Approval identity={identity} /> });
  }
  if (front.originality)
    pages.push({ key: "orisinalitas", content: <Originality identity={identity} /> });
  if (front.abstract.trim())
    pages.push({
      key: "abstrak",
      content: (
        <Prose
          title="ABSTRAK"
          text={front.abstract}
          labels={labels}
          keywords={["Kata Kunci", front.keywords]}
        />
      ),
    });
  if (front.abstract_en.trim())
    pages.push({
      key: "abstract",
      content: (
        <Prose
          title="ABSTRACT"
          text={front.abstract_en}
          labels={labels}
          keywords={["Keywords", front.keywords_en]}
        />
      ),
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
  if (front.thanks.trim())
    pages.push({
      key: "terima-kasih",
      content: <Prose title="UCAPAN TERIMA KASIH" text={front.thanks} labels={labels} />,
    });
  if (front.contents) pages.push({ key: "isi", content: <Contents draft={draft} /> });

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
    if (wanted && rows.length)
      pages.push({ key: type, content: <Listing title={title} rows={rows} /> });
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
      style={{ paddingLeft: cm(0.75 * (level - 1)), marginTop: level === 1 ? pt(6) : 0 }}
    >
      <span>{text}</span>
      <span aria-hidden className="mb-[0.3em] grow border-b-2 border-dotted border-black/60" />
    </li>
  );
  return (
    <>
      <Heading>DAFTAR ISI</Heading>
      <ul className="leading-snug">
        {front.approval &&
          line(
            `LEMBAR PENGESAHAN${isCapstoneDocument(draft.identity) ? " DOKUMEN" : ""}`,
            1,
            "pengesahan",
          )}
        {front.originality && line("LEMBAR PERNYATAAN ORISINALITAS", 1, "orisinalitas")}
        {front.abstract.trim() && line("ABSTRAK", 1, "abstrak")}
        {front.abstract_en.trim() && line("ABSTRACT", 1, "abstract")}
        {front.preface.trim() && line("KATA PENGANTAR", 1, "pengantar")}
        {front.thanks.trim() && line("UCAPAN TERIMA KASIH", 1, "terima-kasih")}
        {draft.chapters.map((chapter, index) => (
          <Fragment key={chapter.id}>
            {line(chapterHeading(draft.format, index + 1, chapter.title).join(" "), 1, chapter.id)}
            {Object.entries(sectionNumbers(chapter, index + 1)).map(([id, { level, number }]) =>
              line(`${number} ${chapter.sections.find((s) => s.id === id)?.title}`, level, id),
            )}
          </Fragment>
        ))}
        {draft.references.length > 0 &&
          line(numbered ? "Daftar Pustaka" : "DAFTAR PUSTAKA", 1, "pustaka")}
      </ul>
    </>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return (
    <h3
      className="text-center font-bold"
      // Ukurannya diatur per jenis laporan lewat --judul.
      style={{ fontSize: `calc(var(--judul, 14) * ${pt(1)})`, marginBottom: pt(18) }}
    >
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
  layout,
  equations,
}: {
  block: Block;
  layout: Layout;
  equations: Preview["equations"];
  labels: Labels;
  active: Active;
  onPick: Props["onPick"];
}) {
  if (block.type === "paragraph") {
    const spans = sentenceSpans(block.text).map((span, index) => ({ ...span, index }));
    return block.text.split("\n").map((line, row) => {
      const inside = spans.filter((span) => span.line === row);
      if (!inside.length) return null;
      return (
        <p
          key={row}
          className="text-justify hyphens-none"
          // Kalimat yang menyambung rumus tidak menjorok, sama seperti di Word.
          style={{ textIndent: /^\s*\p{Ll}/u.test(line) ? 0 : cm(layout.indent) }}
        >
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
  if (block.type === "equation") {
    const node = equations[block.id];
    return (
      node && (
        <div
          data-active={active?.blockId === block.id || undefined}
          className="grid grid-cols-[1fr_auto_1fr] items-center"
          style={{ marginBlock: pt(6) }}
        >
          <span className="col-start-2">
            <Formula node={node} />
          </span>
          <span className="text-right">{block.numbered && label.replace("Persamaan ", "")}</span>
        </div>
      )
    );
  }
  const source = block.source.trim() && (
    <p
      className={block.type === "figure" ? "text-center" : ""}
      style={{ fontSize: pt(10), lineHeight: 1.15, marginTop: pt(3) }}
    >
      {!/^sumber/i.test(block.source.trim()) && "Sumber: "}
      <Inline text={block.source} labels={labels} />
    </p>
  );
  const caption = (
    <figcaption
      className="text-center"
      style={{ fontSize: "0.92em", lineHeight: 1.2, marginBlock: pt(6) }}
    >
      <b>{label}</b>{" "}
      <span className={layout.boldCaption ? "font-bold" : ""}>
        <Inline text={block.caption} labels={labels} />
      </span>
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
        {source}
      </figure>
    );
  }
  const numeric = numericColumns(block.rows);
  return (
    <figure data-active={isActive || undefined} style={{ marginBlock: pt(12) }}>
      {caption}
      <table
        className="mx-auto border-collapse"
        style={{ fontSize: pt(layout.table), lineHeight: 1.25 }}
      >
        <thead>
          <tr>
            {block.headers.map((cell, index) => (
              <th
                key={index}
                className="border border-black bg-[#d0cece]"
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
      {source}
    </figure>
  );
}

function NumberedHeading({ number, children }: { number?: number; children: ReactNode }) {
  return (
    <h3
      className="flex font-bold"
      style={{ fontSize: pt(14), marginTop: pt(18), marginBottom: pt(6) }}
    >
      {number && (
        <span className="shrink-0" style={{ width: cm(1) }}>
          {number}
        </span>
      )}
      {children}
    </h3>
  );
}

type Shared = {
  labels: Labels;
  active: Active;
  onPick: Props["onPick"];
  layout: Layout;
  equations: Preview["equations"];
};

function ChapterBody({
  chapter,
  number,
  ...shared
}: { chapter: Chapter; number: number } & Shared) {
  const numbers = sectionNumbers(chapter, number);
  return chapter.sections.map((section) => (
    <section key={section.id}>
      {numbers[section.id] && (
        <h4
          className={`flex ${numbers[section.id].level === 2 || shared.layout.boldThird ? "font-bold" : ""}`}
          style={{ marginTop: pt(12), marginBottom: pt(6) }}
        >
          <span
            className="shrink-0"
            style={{ width: cm(numbers[section.id].level === 2 ? shared.layout.indent : 1.27) }}
          >
            {numbers[section.id].number}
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
  const coursework = isCoursework(draft);
  const layout = coursework
    ? COURSEWORK
    : { ...BOOK, boldCaption: draft.format.guideline === "telkom" };
  const shared = { labels, active, onPick, layout, equations: preview?.equations ?? {} };
  const cited = preview && preview.bibliography.length > 0;
  return (
    <div className="space-y-5" style={{ "--judul": coursework ? 12 : 14 } as CSSProperties}>
      <Page {...page} plainFooter>
        <Cover draft={draft} preview={preview} />
      </Page>
      {frontPages(draft, labels).map(({ key, content }, index) => (
        <Page
          key={key}
          {...page}
          number={roman(index + 1).toLowerCase()}
          opening={draft.format.chapter_style !== "angka"}
        >
          {content}
        </Page>
      ))}
      {draft.format.chapter_style === "angka" ? (
        <Page {...page}>
          {draft.chapters.map((chapter, index) => (
            <div key={chapter.id} data-chapter={chapter.id}>
              <NumberedHeading number={index + 1}>{chapter.title}</NumberedHeading>
              <ChapterBody chapter={chapter} number={index + 1} {...shared} />
            </div>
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
            <div key={chapter.id} data-chapter={chapter.id}>
              <Page {...page}>
                <Heading>
                  {chapterHeading(draft.format, index + 1, chapter.title)[0]}
                  <br />
                  {upper(chapter.title)}
                </Heading>
                <ChapterBody chapter={chapter} number={index + 1} {...shared} />
              </Page>
            </div>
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
