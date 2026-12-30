import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { completeDraft, emptyDraft } from "./draft.ts";
import { applyTemplate, chaptersFor, CAMPUSES, REPORT_TYPES, usesTemplateChapters } from "./templates.ts";
import type { Draft } from "./types.ts";

const titles = (draft: Draft) => draft.chapters.map((chapter) => chapter.title);

function write(draft: Draft) {
  const block = draft.chapters[0].sections[0].blocks[0];
  if (block.type === "paragraph") block.text = "Sudah ditulis.";
}

test("setiap kampus punya susunan bab untuk setiap jenis laporan", () => {
  for (const campus of CAMPUSES) {
    for (const type of REPORT_TYPES) {
      const draft = emptyDraft();
      applyTemplate(draft, campus, type);
      assert.equal(draft.format.guideline, campus);
      assert.equal(draft.identity.doc_type, type);
      assert.ok(draft.chapters.length >= 3, `${campus} ${type}`);
      assert.ok(usesTemplateChapters(draft));
    }
  }
});

test("draf baru sudah memakai susunan bab jenis bawaannya", () => {
  assert.ok(usesTemplateChapters(emptyDraft()));
});

test("Telkom University mengisi kampus dan kota yang masih kosong", () => {
  const draft = emptyDraft();
  applyTemplate(draft, "telkom", "tugas_besar");
  assert.equal(draft.identity.university, "Universitas Telkom");
  assert.equal(draft.identity.city, "Bandung");
});

test("nama kampus yang sudah ditulis tidak diganti", () => {
  const draft = emptyDraft();
  draft.identity.university = "Telkom University Surabaya";
  applyTemplate(draft, "telkom", "tugas_besar");
  assert.equal(draft.identity.university, "Telkom University Surabaya");
  assert.equal(draft.identity.city, "");
});

test("pindah ke kampus lain membuang nama kampus yang diisi otomatis", () => {
  const draft = emptyDraft();
  applyTemplate(draft, "telkom", "makalah");
  applyTemplate(draft, "umum", "makalah");
  assert.equal(draft.identity.university, "");
  assert.equal(draft.identity.city, "");
});

test("KP dan TA Telkom memakai nomor kanan atas dan lembar pengesahan", () => {
  for (const type of ["magang", "ta"] as const) {
    const draft = emptyDraft();
    applyTemplate(draft, "telkom", type);
    assert.equal(draft.format.page_number, "kanan_atas");
    assert.equal(draft.front_matter.approval, true);
  }
});

test("pindah dari KP ke praktikum tidak membawa lembar pengesahan", () => {
  const draft = emptyDraft();
  applyTemplate(draft, "telkom", "magang");
  applyTemplate(draft, "telkom", "praktikum");
  assert.equal(draft.front_matter.approval, false);
  assert.equal(draft.format.page_number, "bawah");
  assert.equal(draft.format.chapter_style, "angka");
  assert.equal(titles(draft)[0], "Tujuan Praktikum");
});

test("huruf dan sitasi pilihan pengguna tetap dipakai kalau jenisnya tidak punya aturan", () => {
  const draft = emptyDraft();
  draft.format.font = "arial";
  draft.format.citation_style = "apa";
  applyTemplate(draft, "telkom", "tugas_besar");
  assert.equal(draft.format.font, "arial");
  assert.equal(draft.format.citation_style, "apa");
});

test("bab yang sudah ditulis tidak dibuang, tetapi susunannya bisa ditawarkan", () => {
  const draft = emptyDraft();
  const before = titles(draft);
  write(draft);
  applyTemplate(draft, "telkom", "ta");
  assert.deepEqual(titles(draft), before);
  assert.equal(usesTemplateChapters(draft), false);
  draft.chapters = chaptersFor(draft);
  assert.equal(usesTemplateChapters(draft), true);
});

test("draf KP dari versi lama tetap memakai aturan Telkom", () => {
  const old = { format: { guideline: "telu_fte", margin: "4-3-3-3" } } as unknown as Partial<Draft>;
  const draft = completeDraft(old);
  assert.equal(draft.format.guideline, "telkom");
  assert.equal(draft.format.page_number, "kanan_atas");
  assert.deepEqual(draft.identity.members, []);
});

test("tiap dokumen CD punya susunan bab dan format template FTE", () => {
  const seen = new Set<string>();
  for (const doc of ["CD-1", "CD-2", "CD-3", "CD-4", "CD-5"] as const) {
    const draft = emptyDraft();
    draft.identity.capstone_doc = doc;
    applyTemplate(draft, "telkom", "capstone");
    seen.add(titles(draft).join());
    assert.equal(draft.format.margin, "2.54");
    assert.equal(draft.format.chapter_style, "angka");
    assert.equal(draft.front_matter.approval, true);
    assert.equal(draft.front_matter.contents, false);
  }
  assert.equal(seen.size, 5);
});

test("buku Capstone memakai BAB 1 dan daftar isi", () => {
  const draft = emptyDraft();
  draft.identity.capstone_doc = "buku";
  applyTemplate(draft, "telkom", "capstone");
  assert.equal(draft.format.chapter_style, "bab_angka");
  assert.equal(draft.format.margin, "4-3-3-3");
  assert.equal(draft.front_matter.contents, true);
  assert.equal(titles(draft)[0], "Usulan Gagasan");
});

test("pindah dari Capstone mengembalikan margin dan daftar isi", () => {
  const draft = emptyDraft();
  applyTemplate(draft, "telkom", "capstone");
  applyTemplate(draft, "telkom", "makalah");
  assert.equal(draft.format.margin, "4-3-3-3");
  assert.equal(draft.front_matter.contents, true);
});

test("tugas besar Telkom memakai margin 2,54, daftar gambar, dan bab akhir Kesimpulan dan Saran", () => {
  const draft = emptyDraft();
  applyTemplate(draft, "telkom", "tugas_besar");
  assert.equal(draft.format.margin, "2.54");
  assert.ok(draft.front_matter.list_of_figures && draft.front_matter.list_of_tables);
  assert.equal(titles(draft).at(-1), "Kesimpulan dan Saran");
  assert.deepEqual(
    draft.chapters[0].sections.map((section) => section.title),
    ["Latar Belakang", "Rumusan Masalah", "Tujuan", "Batasan Masalah", "Manfaat", "Tahapan Perancangan"],
  );
});

test("Telkom University memakai desain Kampus selama desainnya belum dipilih", () => {
  const draft = emptyDraft();
  applyTemplate(draft, "telkom", "makalah");
  assert.equal(draft.slides.theme, "kampus");
  draft.slides.theme = "malam";
  applyTemplate(draft, "telkom", "ta");
  assert.equal(draft.slides.theme, "malam");
});

test("contoh data memakai susunan bab jenis laporannya", () => {
  for (const name of ["contoh", "contoh-tubes", "contoh-kp", "contoh-capstone"]) {
    const file = new URL(`../public/${name}.json`, import.meta.url);
    assert.ok(usesTemplateChapters(JSON.parse(readFileSync(file, "utf8"))), name);
  }
});
