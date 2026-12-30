import assert from "node:assert/strict";
import { test } from "node:test";
import { applyGuideline, completeDraft, emptyDraft } from "./draft.ts";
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

test("pedoman KP mengatur format dan susunan bab kosong", () => {
  const draft = emptyDraft();
  draft.format.margin = "3-3-3-3";
  applyGuideline(draft, "telu_fte");
  assert.equal(draft.format.margin, "4-3-3-3");
  assert.equal(draft.identity.doc_type, "magang");
  assert.equal(draft.front_matter.approval, true);
  assert.deepEqual(
    draft.chapters.map((chapter) => chapter.title),
    [
      "Pendahuluan",
      "Profil Institusi Kerja Praktik",
      "Kegiatan Kerja Praktik dan Pembahasan Kritis",
      "Simpulan dan Saran",
    ],
  );
});

test("pedoman KP tidak membuang bab yang sudah ditulis", () => {
  const draft = emptyDraft();
  const block = draft.chapters[0].sections[0].blocks[0];
  if (block.type === "paragraph") block.text = "Sudah ditulis.";
  applyGuideline(draft, "telu_fte");
  assert.equal(draft.chapters.length, 5);
});
