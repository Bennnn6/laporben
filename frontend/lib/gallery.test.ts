import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyDraft } from "./draft.ts";
import { guideFor, isSpecific } from "./guide.ts";
import { findTemplate, GALLERY, putTemplate, searchTemplates } from "./gallery.ts";

test("setiap template punya ID unik dan bab yang bertajuk", () => {
  assert.ok(GALLERY.length >= 25);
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
