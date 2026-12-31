import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyDraft, newBlock, newChapter } from "./draft.ts";
import { addToAppendix, figuresOf, stepsOf, withPoints } from "./steps.ts";

const state = (draft: ReturnType<typeof emptyDraft>) =>
  Object.fromEntries(stepsOf(draft).map(({ id, left, done }) => [id, { left, done }]));

test("langkah identitas selesai setelah judul dan nama terisi", () => {
  const draft = emptyDraft();
  draft.identity.title = "";
  draft.identity.author = "";
  assert.deepEqual(state(draft).identitas, { left: 2, done: false });
  draft.identity.title = "Uji";
  draft.identity.author = "Mahasiswa Satu";
  assert.deepEqual(state(draft).identitas, { left: 0, done: true });
});

test("laporan tanpa gambar tidak dianggap kurang gambar, tetapi juga belum bercentang", () => {
  assert.deepEqual(state(emptyDraft()).gambar, { left: 0, done: false });
});

test("gambar tanpa file dan tanpa keterangan ditagih di langkah gambar, bukan di isi", () => {
  const draft = emptyDraft();
  draft.chapters = [newChapter("Pendahuluan")];
  const [section] = draft.chapters[0].sections;
  const text = newBlock("paragraph");
  if (text.type === "paragraph") text.text = "Sudah ditulis.";
  section.blocks = [text, newBlock("figure")];
  assert.equal(state(draft).gambar.left, 2);
  assert.equal(state(draft).isi.left, 0);
  assert.equal(state(draft).isi.done, true);
});

test("langkah unduh baru siap kalau yang wajib sudah terisi", () => {
  const draft = emptyDraft();
  draft.identity.title = "";
  assert.equal(state(draft).unduh.done, false);
  draft.identity.title = "Uji";
  draft.identity.author = "Mahasiswa Satu";
  assert.equal(state(draft).unduh.done, true);
});

test("gambar yang diunggah sekaligus masuk ke satu lampiran, dan lampiran yang ada dipakai lagi", () => {
  const draft = emptyDraft();
  const before = draft.chapters.length;
  addToAppendix(draft, ["data:a", "data:b"]);
  assert.equal(draft.chapters.length, before + 1);
  const added = draft.chapters.at(-1)!;
  assert.equal(added.role, "appendix");
  assert.equal(added.title, "Dokumentasi");
  const target = addToAppendix(draft, ["data:c"]);
  assert.equal(draft.chapters.length, before + 1);
  const found = figuresOf(draft);
  assert.deepEqual(found.map(({ block }) => block.image), ["data:a", "data:b", "data:c"]);
  assert.equal(target, `ket:${found[2].block.id}`);
  assert.ok(found.every(({ place }) => place === "Dokumentasi"));
});

test("poin dari halaman depan menjadi judul dan paragraf pertama", () => {
  const draft = emptyDraft();
  withPoints(draft, " Uji WiFi ", "- Sinyal melemah.\n\n* Jarak 15 meter.\nBiasa");
  assert.equal(draft.identity.title, "Uji WiFi");
  const texts = draft.chapters[0].sections[0].blocks.map((b) => (b.type === "paragraph" ? b.text : b.type));
  assert.deepEqual(texts, ["Sinyal melemah.", "Jarak 15 meter.", "Biasa"]);
});

test("tempat gambar yang masih kosong di template belum dihitung selesai", () => {
  const draft = emptyDraft();
  draft.chapters = [newChapter("Desain")];
  draft.chapters[0].sections[0].blocks = [newBlock("figure")];
  assert.deepEqual(state(draft).gambar, { left: 0, done: false });
});
