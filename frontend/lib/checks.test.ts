import assert from "node:assert/strict";
import { test } from "node:test";
import { findIssues, progress } from "./checks.ts";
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
    draft.chapters[3].sections[0].blocks.push({ type: "paragraph", id: "p1", text: "Isi" });
    draft.chapters[3].sections[0].blocks.push({
      type: "figure",
      id: "g1",
      caption: "",
      source: "",
      image: null,
      drawing: null,
    });
  });
  assert.ok(found.includes("Gambar di Hasil belum diunggah"));
  assert.ok(found.includes("Gambar di Hasil belum punya keterangan"));
});

test("kemajuan naik saat bagian diisi", () => {
  const draft = emptyDraft();
  const { total } = progress(draft);
  assert.equal(progress(draft).done, 0);
  draft.identity.title = "Judul";
  const block = draft.chapters[0].sections[0].blocks[0];
  if (block.type === "paragraph") block.text = "Isi";
  assert.deepEqual(progress(draft), { done: 2, total });
});

test("subbab kosong ditagih sekali dan menuju tempat mengetiknya", () => {
  const draft = emptyDraft();
  draft.chapters[1].sections[0].blocks = [
    { type: "table", id: "t1", caption: "", source: "", headers: ["", ""], rows: [["", ""]] },
  ];
  const found = findIssues(draft).filter((issue) => issue.message.includes("Dasar Teori"));
  assert.deepEqual(found.map((issue) => issue.target), ["sel:t1:0:0"]);
});
