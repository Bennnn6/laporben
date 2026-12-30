import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyDraft } from "./draft.ts";
import { starterPreface } from "./preface.ts";

test("kata pengantar awal memakai data sampul", () => {
  const draft = emptyDraft();
  assert.match(starterPreface(draft), /penulis panjatkan.*\[judul laporan\]/);
  draft.identity.title = "Uji WiFi";
  draft.identity.course = "Komunikasi Radio";
  draft.identity.members = [{ name: "Dua", student_id: "" }];
  const text = starterPreface(draft);
  assert.match(text, /kami panjatkan.*“Uji WiFi”/);
  assert.match(text, /mata kuliah Komunikasi Radio\./);
});
