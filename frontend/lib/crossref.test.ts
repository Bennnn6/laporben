import assert from "node:assert/strict";
import { test } from "node:test";
import { findDoi, toReference } from "./crossref.ts";

test("DOI ditemukan di dalam tautan maupun kalimat", () => {
  assert.equal(findDoi("https://doi.org/10.1109/ACCESS.2020.123"), "10.1109/ACCESS.2020.123");
  assert.equal(findDoi("lihat 10.1000/xyz-1."), "10.1000/xyz-1");
  assert.equal(findDoi("path loss indoor"), undefined);
});

test("artikel jurnal dari Crossref menjadi entri pustaka", () => {
  const reference = toReference(
    {
      DOI: "10.1/a",
      type: "journal-article",
      title: ["Indoor <i>WiFi</i> &amp; Loss"],
      author: [{ given: "Ada", family: "Contoh" }, { name: "Tim Uji" }],
      issued: { "date-parts": [[2021, 3]] },
      "container-title": ["Jurnal Contoh"],
      volume: "9",
      page: "1-8",
    },
    [],
  );
  assert.equal(reference.key, "pustaka-1");
  assert.equal(reference.type, "journal");
  assert.equal(reference.title, "Indoor WiFi & Loss");
  assert.deepEqual(reference.authors, ["Ada Contoh", "Tim Uji"]);
  assert.equal(reference.year, "2021");
  assert.equal(reference.url, "https://doi.org/10.1/a");
});

test("buku memakai penerbit, dan data yang hilang tidak membuat gagal", () => {
  const book = toReference({ type: "book", publisher: "Penerbit" }, []);
  assert.equal(book.container, "Penerbit");
  assert.equal(book.year, "");
  assert.equal(toReference({ issued: { "date-parts": [[null]] } }, []).year, "");
});
