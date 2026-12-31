"use client";

import { Fragment, type ReactNode } from "react";
import { lecturerRole , printedChapters } from "@/lib/draft";
import { chapterHeading, isAppendix, numberChapters, referencesTitle, sectionNumbers } from "@/lib/headings";
import type { FrontText } from "@/lib/paper";
import { CAPSTONE_DOCS } from "@/lib/templates";
import { plain, upper, type Labels } from "@/lib/text";
import type { Draft } from "@/lib/types";
import { IdentityText } from "./cover";
import { RichText } from "./rich-text";
import { cm, Heading, Lines, pt, type Line } from "./sheet";

type Pages = Record<string, string>;

const NO_LABELS: Labels = { assets: {}, citations: {} };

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

/** Nama dan NIP bisa diketik langsung. Yang kosong tercetak sebagai titik-titik. */
function Signatures({ draft, signers }: { draft: Draft; signers: Signer[] }) {
  return (
    <div className="flex flex-wrap justify-evenly gap-x-4">
      {signers.map(([role, name, number]) => (
        <div key={role}>
          <p>{role}</p>
          <p className="font-bold underline" style={{ marginTop: "4.5em" }}>
            <IdentityText draft={draft} field={name} />
          </p>
          <p>
            NIP <IdentityText draft={draft} field={number} />
          </p>
        </div>
      ))}
    </div>
  );
}

const dots = "....................";

/** Lembar pengesahan buku TA dan buku Capstone. */
function BookApproval({ draft }: { draft: Draft }) {
  const { identity } = draft;
  const thesis = identity.doc_type === "ta";
  const label = identity.doc_label || "Tugas Akhir";
  return (
    <div className="space-y-[1.5em] text-center leading-tight">
      <Heading>
        LEMBAR PENGESAHAN
        <br />
        {thesis ? label.toUpperCase() : "BUKU CAPSTONE DESIGN"}
      </Heading>
      <Lines lines={[[upper(plain(identity.title, NO_LABELS)), 14, true]]} />
      {identity.title_en && <p className="font-bold italic">({upper(identity.title_en)})</p>}
      <div>
        <Lines
          lines={[
            [
              `Telah disetujui dan disahkan sebagai ${thesis ? `Buku ${label}` : "bagian dari Capstone Design"}`,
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
        draft={draft}
        signers={[
          ["Pembimbing I", "supervisor", "supervisor_id"],
          ["Pembimbing II", "supervisor_2", "supervisor_2_id"],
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
    ["Jumlah Halaman", "dihitung otomatis"],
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

function Approval({ draft }: { draft: Draft }) {
  const { identity } = draft;
  if (["ta", "capstone"].includes(identity.doc_type)) return <BookApproval draft={draft} />;
  const internship = identity.doc_type === "magang";
  const signers: Signer[] = [
    [
      internship ? "Pembimbing Akademik" : lecturerRole(identity),
      "supervisor",
      "supervisor_id",
    ],
  ];
  if (internship)
    signers.push(["Pembimbing Lapangan", "field_supervisor", "field_supervisor_id"]);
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
      <Signatures draft={draft} signers={signers} />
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
        Dengan ini saya menyatakan bahwa {(identity.doc_type === "ta" && identity.doc_label) ||
          (STATEMENT_SUBJECT[identity.doc_type] ?? "laporan")} berikut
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

const FRONT_TEXTS: [
  field: FrontText,
  title: string,
  keywords?: [field: "keywords" | "keywords_en", label: string],
][] = [
  ["abstract", "ABSTRAK", ["keywords", "Kata Kunci"]],
  ["abstract_en", "ABSTRACT", ["keywords_en", "Keywords"]],
  ["preface", "KATA PENGANTAR"],
  ["thanks", "UCAPAN TERIMA KASIH"],
];

const FRONT_HINTS: Record<FrontText, string> = {
  abstract: "Ringkas masalah, cara, hasil, dan kesimpulannya dalam satu paragraf, 150 sampai 250 kata.",
  abstract_en: "Terjemahan abstrak dalam bahasa Inggris.",
  preface: "Ucapan syukur, tujuan laporan ini, dan harapanmu untuk pembaca.",
  thanks: "Siapa yang membantu, dan apa bantuannya?",
};

function Prose({ title, field, text }: { title: string; field: FrontText; text: string }) {
  return (
    <>
      <Heading>{title}</Heading>
      {text.split("\n").map((line, index) => (
        <RichText
          key={index}
          as="p"
          k={`depan:${field}:${index}`}
          value={line}
          label={`${title}, paragraf ${index + 1}`}
          hint={index === 0 ? FRONT_HINTS[field] : ""}
          className="text-justify"
          style={{ textIndent: cm(1) }}
        />
      ))}
    </>
  );
}

/** Judul, titik-titik, dan nomor halamannya. */
function Leader({ text, page }: { text: string; page?: string }) {
  return (
    <>
      <span>{text}</span>
      <span aria-hidden className="mb-[0.3em] grow border-b-2 border-dotted border-black/60" />
      {page && <span className="self-end tabular-nums">{page}</span>}
    </>
  );
}

type Row = { id: string; text: string };

function Listing({ title, rows, pages }: { title: string; rows: Row[]; pages: Pages }) {
  return (
    <>
      <Heading>{title}</Heading>
      <ul className="leading-snug">
        {rows.map(({ id, text }) => (
          <li key={id} className="flex gap-1">
            <Leader text={text} page={pages[id]} />
          </li>
        ))}
      </ul>
    </>
  );
}

const isCapstoneDocument = ({ doc_type, capstone_doc }: Draft["identity"]) =>
  doc_type === "capstone" && capstone_doc !== "buku";

/** Urutannya sama dengan backend/app/docx_engine/front.py. */
export function frontPages(
  draft: Draft,
  labels: Labels,
  numbers: Pages = {},
): { key: string; content: ReactNode }[] {
  const { front_matter: front, identity } = draft;
  const pages: { key: string; content: ReactNode }[] = [];
  const isGroup = authorsOf(identity).length > 1;
  if (front.approval && isCapstoneDocument(identity)) {
    pages.push({ key: "pengesahan", content: <DocumentApproval draft={draft} /> });
    pages.push({ key: "revisi", content: <RevisionTimeline revisions={front.revisions} /> });
  } else if (front.approval) {
    pages.push({ key: "pengesahan", content: <Approval draft={draft} /> });
  }
  if (front.originality)
    pages.push({ key: "orisinalitas", content: <Originality identity={identity} /> });
  for (const [field, title, keywords] of FRONT_TEXTS)
    if (front[field])
      pages.push({
        key: field,
        content: (
          <>
            <Prose title={title} field={field} text={front[field]} />
            {keywords && (
              <p style={{ marginTop: pt(12) }}>
                <b>{keywords[1]}:</b>{" "}
                <RichText
                  as="span"
                  k={`depan:${keywords[0]}`}
                  value={front[keywords[0]]}
                  label={keywords[1]}
                  hint="pisahkan dengan koma"
                  className="italic"
                />
              </p>
            )}
            {field === "preface" && (
              <>
                <p className="text-right" style={{ marginTop: pt(24) }}>
                  {isGroup ? "Tim Penulis" : "Penulis"}
                </p>
                {!isGroup && (
                  <p className="text-right" style={{ marginTop: pt(42) }}>
                    {identity.author}
                  </p>
                )}
              </>
            )}
          </>
        ),
      });
  if (front.contents) pages.push({ key: "isi", content: <Contents draft={draft} pages={numbers} /> });

  const blocks = draft.chapters.flatMap((chapter) => chapter.sections.flatMap((s) => s.blocks));
  for (const [wanted, type, title] of [
    [front.list_of_figures, "figure", "DAFTAR GAMBAR"],
    [front.list_of_tables, "table", "DAFTAR TABEL"],
  ] as const) {
    const rows = blocks.flatMap((block) =>
      block.type === type
        ? [{ id: block.id, text: `${labels.assets[block.id] ?? ""} ${plain(block.caption, labels)}` }]
        : [],
    );
    if (wanted && rows.length)
      pages.push({ key: type, content: <Listing title={title} rows={rows} pages={numbers} /> });
  }
  return pages;
}

function Contents({ draft, pages }: { draft: Draft; pages: Pages }) {
  const { front_matter: front } = draft;
  const chapters = numberChapters(printedChapters(draft.chapters));
  const line = (text: string, level: number, key: string) => (
    <li
      key={key}
      className={`flex gap-1 ${level === 1 ? "font-bold" : ""}`}
      style={{ paddingLeft: cm(0.75 * (level - 1)), marginTop: level === 1 ? pt(6) : 0 }}
    >
      <Leader text={text} page={pages[key]} />
    </li>
  );
  const entry = ({ number, chapter }: (typeof chapters)[number]) => (
    <Fragment key={chapter.id}>
      {line(chapterHeading(draft.format, number, chapter.title).join(" "), 1, chapter.id)}
      {Object.entries(sectionNumbers(chapter, number)).map(([id, section]) =>
        line(
          `${section.number} ${chapter.sections.find((s) => s.id === id)?.title}`,
          section.level,
          id,
        ),
      )}
    </Fragment>
  );
  return (
    <>
      <Heading>DAFTAR ISI</Heading>
      <ul className="leading-snug">
        {front.approval &&
          line(
            isCapstoneDocument(draft.identity) ? "Lembar Pengesahan Dokumen" : "LEMBAR PENGESAHAN",
            1,
            "pengesahan",
          )}
        {front.approval &&
          isCapstoneDocument(draft.identity) &&
          line("Timeline Revisi Dokumen", 1, "revisi")}
        {front.originality && line("LEMBAR PERNYATAAN ORISINALITAS", 1, "orisinalitas")}
        {front.abstract && line("ABSTRAK", 1, "abstract")}
        {front.abstract_en && line("ABSTRACT", 1, "abstract_en")}
        {front.preface && line("KATA PENGANTAR", 1, "preface")}
        {front.thanks && line("UCAPAN TERIMA KASIH", 1, "thanks")}
        {chapters.filter(({ number }) => !isAppendix(number)).map(entry)}
        {draft.references.length > 0 &&
          line(referencesTitle(draft).filter(Boolean).join(" "), 1, "pustaka")}
        {chapters.filter(({ number }) => isAppendix(number)).map(entry)}
      </ul>
    </>
  );
}

