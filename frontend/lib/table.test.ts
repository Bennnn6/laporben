import assert from "node:assert/strict";
import { test } from "node:test";
import { numericColumns, parseClipboardTable, pasteInto } from "./table.ts";

test("sel dari Excel ditempel mulai dari sel aktif", () => {
  const cells = parseClipboardTable("1\t-40\r\n5\t-58\r\n");
  assert.deepEqual(cells, [["1", "-40"], ["5", "-58"]]);
  assert.deepEqual(pasteInto([["A", "B"], ["", ""]], 1, 0, cells!), [
    ["A", "B"],
    ["1", "-40"],
    ["5", "-58"],
  ]);
});

test("teks biasa tidak dianggap tabel", () => {
  assert.equal(parseClipboardTable("halo dunia"), null);
});

test("kolom angka dikenali, sel kosong diabaikan", () => {
  assert.deepEqual(numericColumns([["1", "-40,5", "iPerf3"], ["", "75%", "Meteran"]]), [true, true, false]);
});
