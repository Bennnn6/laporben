import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyDraft } from "./draft.ts";
import { fixWords, misspelled } from "./tidy.ts";

const draftWith = (text: string) => {
  const draft = emptyDraft();
  draft.chapters[0].sections[0].blocks = [{ type: "paragraph", id: "a", text }];
  return draft;
};
const textOf = (draft: ReturnType<typeof emptyDraft>) => {
  const block = draft.chapters[0].sections[0].blocks[0];
  return block.type === "paragraph" ? block.text : "";
};

test("kata tidak baku ditemukan beserta gantinya", () => {
  const found = misspelled(draftWith("Analisa resiko dilakukan. Hasil analisa dan resiko dicatat."));
  assert.deepEqual(
    found.map(({ from, to, count }) => [from, to, count]),
    [
      ["analisa", "analisis", 2],
      ["resiko", "risiko", 2],
    ],
  );
});

test("huruf besar di awal dan rujukan tetap", () => {
  const draft = draftWith("Analisa ini memakai *hipotesa* [#analisa] [@resiko].");
  fixWords(draft);
  assert.equal(textOf(draft), "Analisis ini memakai *hipotesis* [#analisa] [@resiko].");
});

test("di dan ke dipisah atau disambung sesuai artinya", () => {
  const draft = draftWith("Alat dibuat disini, di gunakan didalam ruangan. Data dimana? Diatas.");
  fixWords(draft);
  assert.equal(textOf(draft), "Alat dibuat di sini, digunakan di dalam ruangan. Data di mana? Di atas.");
});

test("kata yang mirip tidak ikut berubah", () => {
  const text = "Analisator, dianalisis, diluarkan, dibawahi, praktikum, dan ijinkan-lah nama Tehnika.";
  assert.deepEqual(misspelled(draftWith(text)), []);
});

test("bisa mengganti satu kata saja", () => {
  const draft = draftWith("Analisa resiko");
  fixWords(draft, "resiko");
  assert.equal(textOf(draft), "Analisa risiko");
});

test("spasi ganda dan spasi sebelum koma dirapikan", () => {
  const draft = draftWith("Data  diambil , lalu dihitung .");
  assert.equal(misspelled(draft)[0].from, "spasi berlebih");
  fixWords(draft);
  assert.equal(textOf(draft), "Data diambil, lalu dihitung.");
});

test("memeriksa kata tidak mengubah draf", () => {
  const draft = draftWith("Analisa resiko");
  const before = structuredClone(draft);
  misspelled(draft);
  assert.deepEqual(draft, before);
});
