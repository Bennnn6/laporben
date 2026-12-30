import assert from "node:assert/strict";
import { test } from "node:test";
import { canonical, parseRich, richLength, toMarked, type Unit } from "./rich.ts";

const units = (text: string, italic: [number, number]): Unit[] =>
  text.split("").map((char, index) => ({
    text: char,
    italic: index >= italic[0] && index < italic[1],
  }));

test("teks bertanda kembali sama setelah dibaca dan ditulis", () => {
  for (const text of [
    "Nilai *throughput* turun [@pustaka-1].",
    "*path loss* pada [#tabel-2-1], lalu *uplink* dan *downlink*",
    "2 * 3 * 4 = 24",
    "Baris satu\nBaris *dua*",
    "",
  ])
    assert.equal(toMarked(parseRich(text)), text);
});

test("rujukan dihitung satu posisi kursor", () => {
  assert.equal(richLength("a [@x] b"), 5);
});

test("miring di sebagian kata diperluas ke seluruh kata", () => {
  assert.equal(toMarked(units("nilai throughput turun", [8, 11])), "nilai *throughput* turun");
});

test("spasi di ujung pilihan tidak ikut dimiringkan", () => {
  assert.equal(toMarked(units("nilai path loss turun", [5, 16])), "nilai *path loss* turun");
});

test("miring tidak melewati baris", () => {
  assert.equal(toMarked(units("satu\ndua", [0, 8])), "*satu*\n*dua*");
});

test("spasi khusus dari browser dianggap spasi biasa", () => {
  assert.equal(canonical("a\u00a0b"), "a b");
});
