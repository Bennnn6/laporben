import assert from "node:assert/strict";
import { test } from "node:test";
import { findIssues } from "./checks.ts";
import { emptyDraft } from "./draft.ts";
import type { Draft } from "./types.ts";

function messages(change: (draft: Draft) => void) {
  const draft = emptyDraft();
  change(draft);
  return findIssues(draft).map((issue) => issue.message);
}

test("judul dan nama kosong menghalangi export", () => {
  const blocking = findIssues(emptyDraft()).filter((issue) => issue.blocking);
  assert.deepEqual(blocking.map((issue) => issue.message), ["Judul belum diisi", "Nama belum diisi"]);
});

test("sitasi ke pustaka yang sudah dihapus dilaporkan", () => {
  const found = messages((draft) => {
    const block = draft.chapters[0].sections[0].blocks[0];
    if (block.type === "paragraph") block.text = "Naik [@hilang].";
  });
  assert.ok(found.includes("Latar Belakang merujuk pustaka yang sudah tidak ada"));
});

test("gambar tanpa file dilaporkan", () => {
  const found = messages((draft) => {
    draft.chapters[3].sections[0].blocks.push({
      type: "figure",
      id: "g1",
      caption: "",
      source: "",
      image: null,
    });
  });
  assert.ok(found.includes("Gambar di Hasil belum diunggah"));
  assert.ok(found.includes("Gambar di Hasil belum punya keterangan"));
});
