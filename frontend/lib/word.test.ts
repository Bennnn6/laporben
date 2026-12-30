import assert from "node:assert/strict";
import { test } from "node:test";
import { DOMParser } from "@xmldom/xmldom";
import { strToU8, zipSync } from "fflate";
import { emptyDraft } from "./draft.ts";
import { draftFromWord } from "./word-draft.ts";
import { readWord, type ParseXml } from "./word.ts";

const parseXml = ((xml: string) =>
  new DOMParser().parseFromString(xml, "text/xml")) as unknown as ParseXml;

const NS =
  'xmlns:w="w" xmlns:m="m" xmlns:r="r" xmlns:a="a" xmlns:wp="wp" xmlns:pic="pic" xmlns:mc="mc"';
const r = (text: string, props = "") =>
  `<w:r>${props && `<w:rPr>${props}</w:rPr>`}<w:t xml:space="preserve">${text}</w:t></w:r>`;
const p = (content: string, props = "") => `<w:p><w:pPr>${props}</w:pPr>${content}</w:p>`;
const t = (text: string, style = "") => p(r(text), style && `<w:pStyle w:val="${style}"/>`);
const mr = (text: string) => `<m:r><m:t>${text}</m:t></m:r>`;
const cell = (content: string, props = "") => `<w:tc><w:tcPr>${props}</w:tcPr>${content}</w:tc>`;
const table = (...rows: string[][]) =>
  `<w:tbl>${rows.map((row) => `<w:tr>${row.map((text) => cell(t(text))).join("")}</w:tr>`).join("")}</w:tbl>`;
const picture = (id: string) =>
  `<w:r><w:drawing><wp:inline><a:blip r:embed="${id}"/></wp:inline></w:drawing></w:r>`;

const STYLES = `<w:styles ${NS}>
  <w:style w:type="paragraph" w:styleId="Normal" w:default="1"><w:name w:val="Normal"/><w:pPr><w:spacing w:line="360"/></w:pPr><w:rPr><w:rFonts w:ascii="Arial"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Judul1"><w:name w:val="heading 1"/></w:style>
  <w:style w:type="paragraph" w:styleId="Judul2"><w:name w:val="heading 2"/></w:style>
  <w:style w:type="paragraph" w:styleId="Khusus"><w:name w:val="Sub"/><w:pPr><w:outlineLvl w:val="2"/></w:pPr></w:style>
  <w:style w:type="paragraph" w:styleId="TOC1"><w:name w:val="toc 1"/></w:style>
  <w:style w:type="paragraph" w:styleId="Ket"><w:name w:val="caption"/></w:style>
</w:styles>`;
const NUMBERING = `<w:numbering ${NS}>
  <w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum>
  <w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum>
  <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>
</w:numbering>`;
const RELS = `<Relationships><Relationship Id="g1" Target="media/a.png"/><Relationship Id="g2" Target="media/b.png"/><Relationship Id="g3" Target="media/c.emf"/></Relationships>`;
const numbered = (text: string, id = 1) =>
  p(r(text), `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${id}"/></w:numPr>`);

function word(body: string, margin = 1440): Uint8Array {
  const side = ["top", "right", "bottom", "left"].map((s) => `w:${s}="${margin}"`).join(" ");
  return zipSync({
    "word/document.xml": strToU8(
      `<w:document ${NS}><w:body>${body}<w:sectPr><w:pgMar ${side}/></w:sectPr></w:body></w:document>`,
    ),
    "word/styles.xml": strToU8(STYLES),
    "word/numbering.xml": strToU8(NUMBERING),
    "word/_rels/document.xml.rels": strToU8(RELS),
    "word/media/a.png": strToU8("A"),
    "word/media/b.png": strToU8("B"),
    "word/media/c.emf": strToU8("C"),
  });
}

const COVER = [
  t("TUGAS BESAR"),
  t("SISTEM KOMUNIKASI SELULER"),
  p(r("PERANCANGAN ") + r("COVERAGE PLANNING", "<w:i/>") + r(" DI KOTA CONTOH")),
  p(picture("g1")),
  t("Disusun oleh:"),
  table(["Nama Satu", "000000000001"], ["Nama Dua", "000000000002"]),
  t("PROGRAM STUDI S1 TEKNIK TELEKOMUNIKASI"),
  t("FAKULTAS TEKNIK ELEKTRO"),
  t("UNIVERSITAS TELKOM"),
  t("2026"),
].join("");
const OPENING = p(
  r("BAB I") + "<w:r><w:br/></w:r>" + r("PENDAHULUAN"),
  '<w:pStyle w:val="Judul1"/>',
);

const open = (body: string, margin?: number) =>
  draftFromWord(readWord(word(body, margin), parseXml), emptyDraft());
const blocksOf = (body: string) => {
  const { draft } = open(OPENING + t("1.1\tLatar Belakang", "Judul2") + body);
  return draft.chapters[0].sections[0].blocks;
};
const only = <Type extends string>(block: { type: string } | undefined, type: Type) => {
  assert.equal(block?.type, type);
  return block as never;
};

test("sampul Word mengisi identitas", () => {
  const { draft, logo } = open(COVER + OPENING + t("Isi."));
  const { identity, format } = draft;
  assert.equal(identity.doc_type, "tugas_besar");
  assert.equal(format.guideline, "telkom");
  assert.equal(identity.course, "SISTEM KOMUNIKASI SELULER");
  assert.equal(identity.title, "PERANCANGAN *COVERAGE PLANNING* DI KOTA CONTOH");
  assert.deepEqual(
    [identity.author, identity.student_id, identity.members],
    ["Nama Satu", "000000000001", [{ name: "Nama Dua", student_id: "000000000002" }]],
  );
  assert.equal(identity.study_program, "S1 Teknik Telekomunikasi");
  assert.equal(identity.faculty, "Fakultas Teknik Elektro");
  assert.equal(identity.university, "Universitas Telkom");
  assert.equal(identity.year, 2026);
  assert.equal(logo?.name, "a.png");
});

test("margin, huruf, dan spasi mengikuti file", () => {
  const { draft } = open(OPENING + t("Isi."));
  assert.deepEqual(
    [draft.format.margin, draft.format.font, draft.format.spacing],
    ["2.54", "arial", 1.5],
  );
  assert.equal(open(OPENING + t("Isi."), 1701).draft.format.margin, "3-3-3-3");
});

test("judul dikenali dari gaya, daftar isi dilewati", () => {
  const { draft } = open(
    t("DAFTAR ISI") +
      t("BAB I PENDAHULUAN\t1", "TOC1") +
      OPENING +
      t("Latar Belakang", "Judul2") +
      t("Isi.") +
      t("Rincian", "Khusus") +
      t("Isi rinci.") +
      t("DASAR TEORI", "Judul1") +
      t("Teori."),
  );
  assert.deepEqual(
    draft.chapters.map((c) => [c.title, ...c.sections.map((s) => `${s.level}:${s.title}`)]),
    [
      ["Pendahuluan", "2:Latar Belakang", "3:Rincian"],
      ["Dasar Teori", "2:"],
    ],
  );
  assert.equal(draft.front_matter.contents, true);
});

test("miring, hapusan terlacak, dan daftar bernomor", () => {
  const found = blocksOf(
    p(
      r("Memakai ") +
        r("access ", "<w:i/>") +
        r("point", "<w:i/>") +
        `<w:del>${r("dibuang")}</w:del>` +
        `<w:ins>${r(" baru")}</w:ins>` +
        r(" seluas 5 km") +
        r("2", '<w:vertAlign w:val="superscript"/>'),
    ) +
      numbered("Satu") +
      numbered("Dua") +
      numbered("Butir", 2),
  );
  assert.equal(
    (only(found[0], "paragraph") as { text: string }).text,
    "Memakai *access point* baru seluas 5 km²",
  );
  assert.deepEqual(
    found.slice(1).map((b) => b.type === "list" && [b.ordered, b.items]),
    [
      [true, ["Satu", "Dua"]],
      [false, ["Butir"]],
    ],
  );
});

test("tabel, keterangan, sumber, dan sel gabungan", () => {
  const merged = `<w:tbl><w:tr>${cell(t("A"), '<w:gridSpan w:val="2"/>')}${cell(t("B | C"))}</w:tr><w:tr>${cell(t("1"))}${cell(t(""))}${cell(t("3"))}</w:tr></w:tbl>`;
  const found = blocksOf(
    t("Tabel 1.1 Data", "Ket") +
      merged +
      t("Sumber: survei.") +
      table(["X", "Y"], ["1", "2"]) +
      t("Tabel 1.2 Di bawah", "Ket") +
      t("Lihat Tabel 1.2."),
  );
  const first = only(found[0], "table") as {
    headers: string[];
    rows: string[][];
    caption: string;
    source: string;
    id: string;
  };
  assert.deepEqual([first.headers, first.rows], [["A", "", "B | C"], [["1", "", "3"]]]);
  assert.deepEqual([first.caption, first.source], ["Data", "survei."]);
  const second = only(found[1], "table") as { caption: string; id: string };
  assert.equal(second.caption, "Di bawah");
  assert.equal((only(found[2], "paragraph") as { text: string }).text, `Lihat [#${second.id}].`);
});

test("gambar masuk bersama keterangannya, yang bersebelahan digabung", () => {
  const { draft, pictures } = open(
    OPENING +
      p(picture("g1")) +
      p(picture("g2")) +
      t("Gambar 1.1 Hasil", "Ket") +
      t("Gambar 1.2 Diagram dari bentuk Word", "Ket") +
      p(picture("g3")) +
      t("Gambar 1.3 Vektor", "Ket"),
  );
  const found = draft.chapters[0].sections[0].blocks;
  assert.deepEqual(
    found.map((b) => b.type === "figure" && b.caption),
    ["Hasil", "Diagram dari bentuk Word", "Vektor"],
  );
  assert.deepEqual(
    pictures.map(({ blockId, files }) => [blockId, files.map((f) => f.name)]),
    [
      [found[0].id, ["a.png", "b.png"]],
      [found[2].id, ["c.emf"]],
    ],
  );
});

test("tabel tata letak satu kolom dibaca sebagai isi biasa", () => {
  const found = blocksOf(
    `<w:tbl><w:tr>${cell(p(picture("g1")) + t("Gambar 1.1 Dalam kotak", "Ket"))}</w:tr></w:tbl>`,
  );
  assert.equal((only(found[0], "figure") as { caption: string }).caption, "Dalam kotak");
});

test("rumus Word menjadi rumus yang bisa diedit", () => {
  const power = `<m:sSup><m:e>${mr("(1+r)")}</m:e><m:sup>${mr("n")}</m:sup></m:sSup>`;
  const sub = (base: string, low: string) =>
    `<m:sSub><m:e>${mr(base)}</m:e><m:sub>${mr(low)}</m:sub></m:sSub>`;
  const fraction = `<m:f><m:num>${mr("a+b")}</m:num><m:den>${mr("c")}</m:den></m:f>`;
  const root = `<m:rad><m:radPr/><m:deg/><m:e>${mr("x")}</m:e></m:rad>`;
  const found = blocksOf(
    p(
      `<w:r><w:tab/></w:r><m:oMath>${sub("P", "n")}${mr("=")}${power}</m:oMath><w:r><w:tab/></w:r>${r("(3.1)")}`,
    ) +
      p(`<m:oMathPara><m:oMath>${mr("y=")}${fraction}${mr("+")}${root}</m:oMath></m:oMathPara>`) +
      p(r("dengan ") + `<m:oMath>${sub("P", "0")}</m:oMath>` + r(" pada Persamaan (3.1).")),
  );
  const [first, second, third] = found;
  assert.ok(first.type === "equation" && second.type === "equation" && third.type === "paragraph");
  assert.deepEqual([first.text, first.numbered], ["P_{n}=(1+r)^{n}", true]);
  assert.deepEqual([second.text, second.numbered], ["y=(a+b)/(c)+sqrt(x)", false]);
  assert.equal(third.text, `dengan P₀ pada [#${first.id}].`);
});

test("daftar pustaka ikut dan sitasinya tersambung", () => {
  const { draft } = open(
    OPENING +
      t("Menurut [2], hasilnya baik [1], [2]. Rentang [1-3] dan nilai [9].") +
      t("DAFTAR PUSTAKA", "Judul1") +
      p(r("[1]\tA. Penulis, ") + r("Judul", "<w:i/>") + r(", 2020.")) +
      t("[2]\tB. Penulis, “Artikel,” 2021.") +
      t("[3]\tC. Penulis, 2022.") +
      t("LAMPIRAN", "Judul1") +
      t("Kode program."),
  );
  assert.deepEqual(
    draft.references.map(({ type, text }) => [type, text]),
    [
      ["manual", "A. Penulis, *Judul*, 2020."],
      ["manual", "B. Penulis, “Artikel,” 2021."],
      ["manual", "C. Penulis, 2022."],
    ],
  );
  const [a, b, c] = draft.references.map(({ key }) => `[@${key}]`);
  const block = draft.chapters[0].sections[0].blocks[0];
  assert.equal(
    block.type === "paragraph" && block.text,
    `Menurut ${b}, hasilnya baik ${a}, ${b}. Rentang ${a}, ${b}, ${c} dan nilai [9].`,
  );
  assert.equal(draft.chapters.length, 1);
});

test("halaman awal ikut terbaca", () => {
  const { draft } = open(
    t("LEMBAR PENGESAHAN") +
      t("Menyetujui,") +
      t("ABSTRAK", "Judul1") +
      t("Ringkasan isi.") +
      t("Kata kunci: suhu, sensor") +
      t("KATA PENGANTAR", "Judul1") +
      t("Puji syukur.") +
      t("Bandung, 1 Januari 2026") +
      t("Penulis") +
      t("DAFTAR GAMBAR", "Judul1") +
      OPENING +
      t("Isi."),
  );
  const front = draft.front_matter;
  assert.deepEqual(
    [front.approval, front.abstract, front.keywords, front.preface],
    [true, "Ringkasan isi.", "suhu, sensor", "Puji syukur."],
  );
  assert.ok(front.list_of_figures && !front.list_of_tables);
});

test("file tanpa judul bab tetap terbuka", () => {
  const { draft, notes } = open(t("Catatan bebas.") + t("Baris kedua."));
  assert.equal(draft.chapters.length, 1);
  assert.equal(draft.chapters[0].sections[0].blocks.length, 2);
  assert.ok(notes.some((note) => /judul bab/i.test(note)));
});

test("file yang bukan Word ditolak dengan pesan jelas", () => {
  assert.throws(() => readWord(strToU8("bukan zip"), parseXml), /bukan file Word/);
  assert.throws(() => readWord(zipSync({ "a.txt": strToU8("a") }), parseXml), /bukan file Word/);
});
