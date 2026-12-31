import assert from "node:assert/strict";
import { test } from "node:test";
import { completeDraft, emptyDraft, newChapter, withoutBlanks } from "./draft.ts";
import type { Draft } from "./types.ts";

test("draf lama tanpa kolom baru tetap bisa dibuka", () => {
  const old = structuredClone(emptyDraft()) as Partial<Draft>;
  old.identity!.title = "Draf lama";
  delete old.slides;
  delete old.front_matter;
  delete (old.format as Partial<Draft["format"]>).guideline;
  delete (old.identity as Partial<Draft["identity"]>).period;
  const draft = completeDraft(old);
  assert.equal(draft.identity.title, "Draf lama");
  assert.equal(draft.identity.period, "");
  assert.equal(draft.format.guideline, "umum");
  assert.equal(draft.slides.theme, "akademik");
  assert.equal(draft.front_matter.approval, false);
});

test("draf lama tetap membuat slide", () => {
  const old = structuredClone(emptyDraft()) as Partial<Draft>;
  old.slides = { theme: "malam", accent: null } as Draft["slides"];
  assert.equal(completeDraft(old).slides.enabled, true);
});

test("tabel dan gambar kosong tidak dicetak, kecuali sudah dirujuk", () => {
  const draft = emptyDraft();
  const section = draft.chapters[0].sections[0];
  section.blocks = [
    { type: "table", id: "t1", caption: "", source: "", headers: [""], rows: [[""]] },
    { type: "figure", id: "g1", caption: "", source: "", image: null, drawing: null },
    { type: "figure", id: "g2", caption: "Peta", source: "", image: null, drawing: null },
    { type: "paragraph", id: "p1", text: "Lihat [#t1]." },
  ];
  const ids = withoutBlanks(draft).chapters[0].sections[0].blocks.map((block) => block.id);
  assert.deepEqual(ids, ["t1", "g2", "p1"]);
});

test("lampiran kosong di ujung tidak dicetak, yang di tengah tetap supaya hurufnya sama", () => {
  const draft = emptyDraft();
  const filled = newChapter("Data", "appendix");
  filled.sections[0].blocks = [{ type: "paragraph", id: "x", text: "Isi" }];
  draft.chapters.push(newChapter("Kode", "appendix"), filled, newChapter("Foto", "appendix"));
  assert.deepEqual(
    withoutBlanks(draft).chapters.slice(5).map((chapter) => chapter.title),
    ["Kode", "Data"],
  );
});
