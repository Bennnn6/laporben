import assert from "node:assert/strict";
import { test } from "node:test";
import cases from "./sentences.cases.json" with { type: "json" };
import { parseInline, printable, sentenceAt, sentenceSpans } from "./text.ts";

test("pemisah kalimat sama dengan versi Python", () => {
  for (const { text, sentences } of cases) {
    const found = sentenceSpans(text).map(({ start, end }) => text.slice(start, end));
    assert.deepEqual(found, sentences);
  }
});

test("kursor menunjuk kalimat yang sedang ditulis", () => {
  const text = "Satu dua. Tiga empat.";
  assert.equal(sentenceAt(text, 3), 0);
  assert.equal(sentenceAt(text, 12), 1);
  assert.equal(sentenceAt(text, text.length), 1);
  assert.equal(sentenceAt("", 0), 0);
});

test("penanda diganti label, dan yang hilang dibuang", () => {
  const labels = { citations: { a: "[1]" }, assets: { t1: "Tabel 3.1" } };
  assert.deepEqual(parseInline("Nilai *path loss* di [#t1] naik [@a]. Lihat [#x].", labels), [
    { text: "Nilai ", italic: false },
    { text: "path loss", italic: true },
    { text: " di Tabel 3.1 naik [1]. Lihat.", italic: false },
  ]);
});

test("karakter tak terlihat dari PDF dibuang tanpa menyambung kata", () => {
  assert.equal(printable("teks\u000cdari\u0002 PDF\u0000\n\tbaru"), "teks dari PDF\n\tbaru");
});
