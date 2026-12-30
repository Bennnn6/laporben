import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyDraft } from "./draft.ts";
import {
  addSection,
  insertNew,
  mergeFront,
  readText,
  splitFront,
  writeText,
  mergeBack,
  moveAt,
  pasteLines,
  removeAt,
  restyle,
  splitLines,
  splitText,
} from "./paper.ts";
import type { Block, Draft } from "./types.ts";

const text = (id: string, value: string): Block => ({ type: "paragraph", id, text: value });
const list = (id: string, ...items: string[]): Block => ({ type: "list", id, items, ordered: true });

function draftWith(...blocks: Block[]): Draft {
  const draft = emptyDraft();
  draft.chapters = [draft.chapters[0]];
  draft.chapters[0].sections = [
    { id: "s1", title: "Satu", level: 2, role: "body", blocks, slide_points: null },
  ];
  return draft;
}
const shape = (draft: Draft) =>
  draft.chapters[0].sections.map((section) => [
    section.title,
    ...section.blocks.map((block) =>
      block.type === "paragraph" ? block.text : block.type === "list" ? block.items : block.type,
    ),
  ]);

test("Enter membagi paragraf dan menaruh kursor di paragraf baru", () => {
  const draft = draftWith(text("a", "Satu dua"));
  const focus = splitText(draft, { id: "a" }, "Satu", " dua");
  assert.deepEqual(shape(draft), [["Satu", "Satu", " dua"]]);
  assert.equal(focus?.key, draft.chapters[0].sections[0].blocks[1].id);
});

test("Enter di butir kosong terakhir menutup daftar", () => {
  const draft = draftWith(list("d", "Satu", ""));
  splitText(draft, { id: "d", item: 1 }, "", "");
  assert.deepEqual(shape(draft), [["Satu", ["Satu"], ""]]);
});

test("Backspace menyambung ke paragraf atau butir sebelumnya", () => {
  const draft = draftWith(text("a", "Satu [@x]"), text("b", " dua"));
  assert.deepEqual(mergeBack(draft, { id: "b" }), { key: "a", at: 6 });
  assert.deepEqual(shape(draft), [["Satu", "Satu [@x] dua"]]);

  const other = draftWith(list("d", "A", "B"), text("t", "C"));
  assert.equal(mergeBack(other, { id: "t" })?.key, "d:1");
  assert.deepEqual(shape(other), [["Satu", ["A", "BC"]]]);
});

test("Backspace tidak menghapus gambar di atas paragraf yang berisi", () => {
  const draft = draftWith(text("a", ""), text("b", "Isi"));
  insertNew(draft, "a", "figure");
  removeAt(draft, "a");
  assert.equal(mergeBack(draft, { id: "b" }), null);
  assert.deepEqual(shape(draft), [["Satu", "figure", "Isi"]]);
});

test("paragraf menjadi subbab dan membawa isi di bawahnya", () => {
  const draft = draftWith(text("a", "Pembuka"), text("b", "Hasil *Uji*"), text("c", "Isi"));
  restyle(draft, { id: "b" }, "sub2");
  assert.deepEqual(shape(draft), [
    ["Satu", "Pembuka"],
    ["Hasil Uji", "Isi"],
  ]);
});

test("judul subbab menjadi paragraf dan isinya bergabung ke atas", () => {
  const draft = draftWith(text("a", "Pembuka"), text("b", "Hasil"), text("c", "Isi"));
  const focus = restyle(draft, { id: "b" }, "sub3");
  assert.equal(draft.chapters[0].sections[1].level, 3);
  restyle(draft, { id: focus!.key }, "paragraph");
  assert.deepEqual(shape(draft), [["Satu", "Pembuka", "Hasil", "Isi"]]);
});

test("paragraf berurutan masuk ke daftar yang sama", () => {
  const draft = draftWith(text("a", "A"), text("b", "B"));
  restyle(draft, { id: "a" }, "ordered");
  restyle(draft, { id: "b" }, "ordered");
  assert.deepEqual(shape(draft), [["Satu", ["A", "B"]]]);
});

test("butir di tengah daftar bisa dijadikan paragraf", () => {
  const draft = draftWith(list("d", "A", "B", "C"));
  restyle(draft, { id: "d", item: 1 }, "paragraph");
  assert.deepEqual(shape(draft), [["Satu", ["A"], "B", ["C"]]]);
  const ids = draft.chapters[0].sections[0].blocks.map((block) => block.id);
  assert.equal(new Set(ids).size, 3);
});

test("sisipan mengisi tempat paragraf kosong tanpa menghapusnya", () => {
  const draft = draftWith(text("a", ""));
  insertNew(draft, "a", "table");
  assert.deepEqual(shape(draft), [["Satu", "table", ""]]);
  insertNew(draft, "s1", "figure");
  assert.deepEqual(shape(draft), [["Satu", "figure", "table", ""]]);
});

test("teks beberapa baris yang ditempel dibagi per paragraf", () => {
  const draft = draftWith(text("a", "awal akhir"));
  const focus = pasteLines(draft, { id: "a" }, "awal ", ["x", "yy"], "akhir");
  assert.deepEqual(shape(draft), [["Satu", "awal x", "yyakhir"]]);
  assert.equal(focus?.at, 2);
  const single = draftWith(text("a", "ab"));
  assert.equal(pasteLines(single, { id: "a" }, "a", ["xx"], "b")?.at, 3);
  assert.deepEqual(shape(single), [["Satu", "axxb"]]);
});

test("blok di ujung subbab pindah ke subbab sebelahnya", () => {
  const draft = draftWith(text("a", "A"), text("b", "B"));
  restyle(draft, { id: "b" }, "sub2");
  const second = draft.chapters[0].sections[1];
  moveAt(draft, "a", 1);
  assert.deepEqual(shape(draft), [
    ["Satu", ""],
    ["B", "A", ""],
  ]);
  moveAt(draft, second.id, -1);
  assert.equal(shape(draft)[0][0], "B");
});

test("subbab terakhir yang dihapus diganti bagian kosong", () => {
  const draft = draftWith(text("a", "A"));
  removeAt(draft, "s1");
  assert.deepEqual(shape(draft), [["", ""]]);
});

test("blok berisi beberapa baris dipecah saat draf dibuka", () => {
  const draft = splitLines(draftWith(text("a", "Satu\n\nDua"), list("d", "x")));
  assert.deepEqual(shape(draft), [["Satu", "Satu", "Dua", ["x"]]]);
  assert.equal(draft.chapters[0].sections[0].blocks[0].id, "a");
});

test("setiap alamat teks bisa ditulis lalu dibaca kembali", () => {
  const draft = draftWith(text("a", ""), list("d", "x", "y"));
  insertNew(draft, "a", "table");
  const table = draft.chapters[0].sections[0].blocks[0];
  draft.identity.members.push({ name: "", student_id: "" });
  draft.front_matter.abstract = "satu\ndua";
  for (const key of [
    "sampul:title",
    "sampul:members.0.name",
    "depan:abstract:1",
    "depan:keywords",
    `bab:${draft.chapters[0].id}`,
    "s1",
    "a",
    "d:1",
    `ket:${table.id}`,
    `sumber:${table.id}`,
    `sel:${table.id}:0:1`,
    `sel:${table.id}:2:0`,
  ]) {
    writeText(draft, key, `isi ${key}`);
    assert.equal(readText(draft, key), `isi ${key}`, key);
  }
  assert.equal(draft.front_matter.abstract, "satu\nisi depan:abstract:1");
});

test("tahun yang belum lengkap disimpan kosong", () => {
  const draft = emptyDraft();
  writeText(draft, "sampul:year", "202");
  assert.equal(draft.identity.year, null);
  writeText(draft, "sampul:year", "2027");
  assert.equal(draft.identity.year, 2027);
});

test("halaman awal yang dikosongkan tetap terbuka", () => {
  const draft = emptyDraft();
  draft.front_matter.preface = "Halo";
  splitFront(draft, "depan:preface:0", "Ha", "lo");
  assert.equal(draft.front_matter.preface, "Ha\nlo");
  assert.deepEqual(mergeFront(draft, "depan:preface:1"), { key: "depan:preface:0", at: 2 });
  writeText(draft, "depan:preface:0", "");
  assert.equal(draft.front_matter.preface, " ");
});

test("subbab baru ditaruh di bawah subbab yang sedang ditulis", () => {
  const draft = draftWith(text("a", "A"));
  addSection(draft, "a", "Dua");
  addSection(draft, "a", "Sisipan");
  assert.deepEqual(shape(draft).map(([title]) => title), ["Satu", "Sisipan", "Dua"]);
});
