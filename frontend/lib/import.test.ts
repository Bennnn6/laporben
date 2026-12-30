import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyDraft } from "./draft.ts";
import { importInto, parseDraft, promptFor } from "./import.ts";
import { applyTemplate } from "./templates.ts";
import type { Block, Chapter } from "./types.ts";

const outline = (chapters: Chapter[]) =>
  chapters.map((c) => [c.title, ...c.sections.map((s) => `${s.level}:${s.title}`)]);
const project = () => {
  const draft = emptyDraft();
  applyTemplate(draft, "telkom", "tugas_besar");
  return draft;
};
const blocks = (chapter: Chapter, index = 0) => chapter.sections[index].blocks;
const text = (block: Block) => (block.type === "paragraph" ? block.text : block.type);

test("teks dari Word dipecah menjadi bab, subbab, dan paragraf", () => {
  const { chapters } = parseDraft(
    "BAB I\nPENDAHULUAN\n1.1 Latar Belakang\nSuhu perlu dijaga.\n\nPemeriksaan manual lambat.\n1.2 Rumusan Masalah\n1. Bagaimana merancang alat?\n2. Berapa selisihnya?\nBAB II DASAR TEORI\nESP32 punya WiFi.\n2.1.1\tSensor DHT22\nSensor digital.",
    project(),
  );
  assert.deepEqual(outline(chapters), [
    ["Pendahuluan", "2:Latar Belakang", "2:Rumusan Masalah"],
    ["Dasar Teori", "2:", "3:Sensor DHT22"],
  ]);
  assert.deepEqual(blocks(chapters[0]).map(text), [
    "Suhu perlu dijaga.",
    "Pemeriksaan manual lambat.",
  ]);
  const list = blocks(chapters[0], 1)[0];
  assert.ok(list.type === "list" && list.ordered);
  assert.deepEqual(list.items, ["Bagaimana merancang alat?", "Berapa selisihnya?"]);
});

test("judul tanpa nomor dikenali dari susunan laporan, juga dalam markdown", () => {
  const { chapters } = parseDraft(
    "# Pendahuluan\n## Latar Belakang\nIsi **penting** di sini.\n\nPerancangan\nRancangan Sistem\n- Sensor\n- Server",
    project(),
  );
  assert.deepEqual(outline(chapters), [
    ["Pendahuluan", "2:Latar Belakang"],
    ["Perancangan", "2:Rancangan Sistem"],
  ]);
  assert.equal(text(blocks(chapters[0])[0]), "Isi penting di sini.");
  const list = blocks(chapters[1])[0];
  assert.ok(list.type === "list" && !list.ordered);
});

test("sampul, daftar isi, dan daftar pustaka tidak ikut menjadi isi bab", () => {
  const { chapters, references } = parseDraft(
    "LAPORAN TUGAS BESAR\nDAFTAR ISI\nBAB I PENDAHULUAN .......... 1\n1.1 Latar Belakang\t1\nBAB I PENDAHULUAN\n1.1 Latar Belakang\nIsi.\nDAFTAR PUSTAKA\n[1] A. Penulis, Judul Buku, 2020.\n[2] B. Penulis, Judul Lain, 2021.",
    project(),
  );
  assert.deepEqual(outline(chapters), [["Pendahuluan", "2:Latar Belakang"]]);
  assert.equal(chapters[0].sections[0].blocks.length, 1);
  assert.deepEqual(
    references.map((reference) => reference.text),
    ["A. Penulis, Judul Buku, 2020.", "B. Penulis, Judul Lain, 2021."],
  );
});

test("tabel dari Word atau markdown menjadi tabel dengan keterangannya", () => {
  for (const table of [
    "Titik\tSuhu\n1\t24,3\n2\t27,8",
    "| Titik | Suhu |\n|---|---|\n| 1 | 24,3 |\n| 2 | 27,8 |",
  ]) {
    const { chapters } = parseDraft(
      `BAB IV HASIL\n4.1 Hasil\nPengukuran ada di bawah.\nTabel 4.1 Suhu tiap titik\n${table}\nGambar 4.1 Grafik suhu`,
      project(),
    );
    const [, found, figure] = blocks(chapters[0]);
    assert.ok(found.type === "table" && figure.type === "figure");
    assert.equal(found.caption, "Suhu tiap titik");
    assert.deepEqual(
      [found.headers, found.rows],
      [
        ["Titik", "Suhu"],
        [
          ["1", "24,3"],
          ["2", "27,8"],
        ],
      ],
    );
    assert.equal(figure.caption, "Grafik suhu");
  }
});

test("baris yang terpotong dari PDF disambung lagi", () => {
  const { chapters } = parseDraft(
    "BAB I PENDAHULUAN\nSuhu ruangan server perlu dijaga supaya\nperangkat tidak rusak.",
    project(),
  );
  assert.equal(
    text(blocks(chapters[0])[0]),
    "Suhu ruangan server perlu dijaga supaya perangkat tidak rusak.",
  );
});

test("angka di awal kalimat tidak dianggap judul subbab", () => {
  const { chapters } = parseDraft(
    "BAB I PENDAHULUAN\n1.1 Latar Belakang\n3.3 Volt adalah tegangan kerja modul ini.",
    project(),
  );
  assert.equal(chapters[0].sections.length, 1);
});

test("teks tanpa judul tidak diimpor sebagai bab", () => {
  assert.deepEqual(parseDraft("Hanya satu paragraf.", project()).chapters, []);
});

test("impor mengisi bab yang ada dan membiarkan bab lain", () => {
  const draft = project();
  importInto(
    draft,
    parseDraft(
      "BAB I PENDAHULUAN\n1.1 Latar Belakang\nIsi baru.\nBAB III PERANCANGAN\n3.1 Diagram Blok\nIsi blok.",
      draft,
    ).chapters,
  );
  assert.deepEqual(
    outline(draft.chapters).map(([title]) => title),
    ["Pendahuluan", "Dasar Teori", "Perancangan", "Hasil dan Analisis", "Kesimpulan dan Saran"],
  );
  assert.equal(text(blocks(draft.chapters[0])[0]), "Isi baru.");
  assert.equal(draft.chapters[0].sections[0].role, "background");
  // Subbab kosong bawaan digantikan oleh subbab milik pengguna.
  assert.deepEqual(outline(draft.chapters)[2], ["Perancangan", "2:Diagram Blok"]);
});

test("impor tidak membuang subbab yang sudah ditulis", () => {
  const draft = project();
  const written = draft.chapters[2].sections[1].blocks[0];
  assert.ok(written.type === "paragraph");
  written.text = "Sudah ditulis.";
  importInto(draft, parseDraft("BAB III PERANCANGAN\n3.1 Diagram Blok\nIsi blok.", draft).chapters);
  assert.deepEqual(outline(draft.chapters)[2], [
    "Perancangan",
    "2:Rancangan Sistem",
    "2:Diagram Blok",
  ]);
});

test("perintah untuk AI memuat susunan laporan dan melarang data karangan", () => {
  const draft = project();
  draft.identity.title = "Pemantau Suhu";
  const prompt = promptFor(draft);
  assert.match(prompt, /Pemantau Suhu/);
  assert.match(prompt, /# Perancangan\n## Alur Pengerjaan/);
  assert.match(prompt, /[Jj]angan mengarang/);
});

test("tanda khas salinan Word dikenali", () => {
  const { chapters } = parseDraft(
    "BAB I\vPENDAHULUAN\n1.1\tLatar Belakang\n\uf0b7\tSatu\n\uf0b7\tDua\n1.\tPertama\n2.\tKedua",
    project(),
  );
  assert.deepEqual(outline(chapters), [["Pendahuluan", "2:Latar Belakang"]]);
  assert.deepEqual(
    blocks(chapters[0]).map((b) => b.type === "list" && [b.ordered, b.items]),
    [
      [false, ["Satu", "Dua"]],
      [true, ["Pertama", "Kedua"]],
    ],
  );
});

test("rumus bernomor dan baris sumber ikut terbaca", () => {
  const { chapters } = parseDraft(
    "BAB I HASIL\n1.1 Perhitungan\nRumusnya sebagai berikut:\nP_n = P_0 × (1 + r)^n\t(3.1)\n\t\t(3.2)\nTabel 3.1 Luas wilayah\nKecamatan\tLuas\nSelatan\t17,41\nSumber: diolah dari [3].\nSetelah tabel.",
    project(),
  );
  const found = blocks(chapters[0]);
  assert.deepEqual(
    found.map((block) => block.type),
    ["paragraph", "equation", "equation", "table", "paragraph"],
  );
  assert.ok(found[1].type === "equation" && found[1].text === "P_n = P_0 × (1 + r)^n");
  assert.ok(found[2].type === "equation" && found[2].text === "");
  assert.ok(found[3].type === "table" && found[3].source === "diolah dari [3].");
  assert.equal(found[3].type === "table" && found[3].rows.length, 1);
});

test("laporan utuh menggantikan bab bawaan yang masih kosong", () => {
  const source =
    "BAB I PENDAHULUAN\n1.1 Latar Belakang\nIsi.\nBAB II WILAYAH PERENCANAAN\nIsi.\nBAB III ANALISIS HASIL PERHITUNGAN\nIsi.\nBAB IV KESIMPULAN DAN SARAN\nIsi.";
  const draft = project();
  importInto(draft, parseDraft(source, draft).chapters);
  assert.deepEqual(
    draft.chapters.map((chapter) => chapter.title),
    ["Pendahuluan", "Wilayah Perencanaan", "Analisis Hasil Perhitungan", "Kesimpulan dan Saran"],
  );

  const started = project();
  const theory = started.chapters[1].sections[0].blocks[0];
  if (theory.type === "paragraph") theory.text = "Sudah ditulis.";
  importInto(started, parseDraft(source, started).chapters);
  assert.ok(started.chapters.some((chapter) => chapter.title === "Dasar Teori"));
});

test("judul tingkat empat dan huruf yang berdiri sendiri tetap menjadi teks", () => {
  const { chapters } = parseDraft(
    "BAB I HASIL\n1.1 Perhitungan\n1.1.1.1\t*Site Capacity*\nIsi.\na. Proyeksi penduduk\nIsi lagi.\na. Satu\nb. Dua",
    project(),
  );
  assert.deepEqual(blocks(chapters[0]).map(text), [
    "1.1.1.1 *Site Capacity*",
    "Isi.",
    "a. Proyeksi penduduk",
    "Isi lagi.",
    "list",
  ]);
});

test("rujukan memakai nama yang terbaca dan tidak bentrok dengan isi draf", () => {
  const source =
    "BAB I HASIL\n1.1 Data\nLihat Tabel 1.1 dan [1].\nTabel 1.1 Data\nA\tB\n1\t2\nDAFTAR PUSTAKA\n[1] A. Penulis, 2020.";
  const draft = project();
  const first = parseDraft(source, draft);
  assert.equal(text(blocks(first.chapters[0])[0]), "Lihat [#tabel-1-1] dan [@pustaka-1].");
  importInto(draft, first.chapters, first.references);

  const second = parseDraft(source.replace("HASIL", "LAIN").replace("2020", "2021"), draft);
  importInto(draft, second.chapters, second.references);
  const ids = draft.chapters.flatMap((c) => c.sections.flatMap((s) => s.blocks.map((b) => b.id)));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(draft.references.map((r) => r.key)).size, 2);
  const added = draft.chapters.find((c) => c.title === "Lain")!;
  const table = blocks(added)[1];
  assert.equal(text(blocks(added)[0]), `Lihat [#${table.id}] dan [@${draft.references[1].key}].`);
});
