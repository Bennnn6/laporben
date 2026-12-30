import assert from "node:assert/strict";
import { test } from "node:test";
import { completeDraft, emptyDraft } from "./draft.ts";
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
