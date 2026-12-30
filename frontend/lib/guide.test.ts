import assert from "node:assert/strict";
import { test } from "node:test";
import { chaptersFor, applyTemplate, REPORT_TYPES, CAPSTONE_DOCS } from "./templates.ts";
import { emptyDraft } from "./draft.ts";
import { guideFor } from "./guide.ts";

test("semua subbab bawaan punya panduan", () => {
  for (const campus of ["telkom", "umum"] as const)
    for (const type of REPORT_TYPES)
      for (const [doc] of type === "capstone" ? CAPSTONE_DOCS : [CAPSTONE_DOCS[0]]) {
        const draft = emptyDraft();
        draft.identity.capstone_doc = doc;
        applyTemplate(draft, campus, type);
        for (const chapter of chaptersFor(draft))
          for (const section of chapter.sections)
            assert.ok(guideFor(section, chapter).ask.length > 10);
      }
});

test("panduan mengikuti judul subbab", () => {
  const draft = emptyDraft();
  const [intro] = draft.chapters;
  assert.match(guideFor(intro.sections[0], intro).ask, /masalah/i);
  assert.notEqual(guideFor(intro.sections[0], intro).ask, guideFor(intro.sections[2], intro).ask);
});
