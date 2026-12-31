import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyDraft, hasWriting, withoutBlanks } from "./draft.ts";
import { guideFor, isSpecific } from "./guide.ts";
import { findTemplate, GALLERY, isOfficial, putTemplate, searchTemplates } from "./gallery.ts";

test("setiap template punya ID unik dan bab yang bertajuk", () => {
  assert.ok(GALLERY.length >= 70);
  assert.equal(new Set(GALLERY.map((item) => item.id)).size, GALLERY.length);
  for (const campus of ["telkom", "umum"] as const)
    for (const item of GALLERY) {
      const draft = emptyDraft();
      putTemplate(draft, item, campus);
      assert.ok(draft.chapters.length, item.id);
      for (const chapter of draft.chapters) {
        assert.ok(chapter.title, item.id);
        assert.ok(chapter.sections.every((section) => section.blocks.length), item.id);
      }
    }
});

test("setiap subbab template punya petunjuk isi yang khusus", () => {
  const plain = GALLERY.filter((item) => item.id !== "kosong").flatMap((item) => {
    const draft = emptyDraft();
    putTemplate(draft, item, "umum");
    return draft.chapters.flatMap((chapter) =>
      chapter.sections
        .filter((section) => !isSpecific(guideFor(section, chapter)))
        .map((section) => `${item.id}: ${chapter.title} / ${section.title}`),
    );
  });
  assert.deepEqual(plain, []);
});

test("template memberi nama sampul, dan ganti jenis menghapusnya", () => {
  const draft = emptyDraft();
  putTemplate(draft, findTemplate("lpj")!, "umum");
  assert.equal(draft.identity.doc_label, "Laporan Pertanggungjawaban Kegiatan");
  assert.equal(draft.front_matter.approval, true);
  putTemplate(draft, findTemplate("makalah")!, "umum");
  assert.equal(draft.identity.doc_label, "");
  assert.equal(draft.front_matter.approval, false);
});

test("bab yang sudah ditulis tidak diganti template", () => {
  const draft = emptyDraft();
  draft.chapters[0].sections[0].blocks = [{ type: "paragraph", id: "a", text: "Isi" }];
  const before = structuredClone(draft.chapters);
  putTemplate(draft, findTemplate("iot")!, "telkom");
  assert.deepEqual(draft.chapters, before);
});

test("template bisa dicari dengan sebutan sehari-hari", () => {
  assert.equal(searchTemplates("tubes")[0].id, "tubes");
  assert.ok(searchTemplates("skripsi").some((item) => item.id === "ta"));
  assert.ok(searchTemplates("arduino").some((item) => item.id === "iot"));
  assert.deepEqual(searchTemplates("zzz"), []);
});

test("template CD-1 sampai CD-3 sama dengan dokumen fakultas", () => {
  const titles = (id: string) => {
    const draft = emptyDraft();
    putTemplate(draft, findTemplate(id)!, "telkom");
    return draft.chapters.map((chapter) => chapter.title);
  };
  assert.deepEqual(titles("capstone-cd-1"), ["Deskripsi Umum Masalah", "Analisis Solusi yang Ada", "Kesimpulan"]);
  assert.deepEqual(titles("capstone-cd-2"), ["Dasar Penentuan Spesifikasi", "Batasan dan Spesifikasi", "Pengukuran/Verifikasi Spesifikasi", "Kesimpulan"]);
  assert.deepEqual(titles("capstone-cd-3"), ["Alternatif Usulan Solusi", "Analisis dan Pemilihan Solusi", "Desain Solusi Terpilih", "Jadwal dan Anggaran"]);
});

test("template baru tidak dianggap sudah berisi, dan tabelnya siap diisi", () => {
  for (const item of GALLERY) {
    const draft = emptyDraft();
    putTemplate(draft, item, "umum");
    assert.equal(hasWriting(draft), false, item.id);
    const printed = withoutBlanks(draft).chapters.flatMap((c) => c.sections.flatMap((s) => s.blocks));
    assert.ok(printed.every((block) => block.type !== "table" && block.type !== "figure"), item.id);
  }
});

test("hanya template dengan dokumen fakultas yang ditandai resmi", () => {
  const official = (campus: "telkom" | "umum") =>
    GALLERY.filter((item) => isOfficial(item, campus)).map((item) => item.id);
  const capstone = ["capstone-cd-1", "capstone-cd-2", "capstone-cd-3", "capstone-cd-4", "capstone-cd-5", "capstone-buku"];
  assert.deepEqual(official("telkom").sort(), [...capstone, "kp", "ta"].sort());
  assert.deepEqual(official("umum").sort(), capstone.sort());
});
