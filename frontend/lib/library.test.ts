import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyDraft } from "./draft.ts";
import { fromBackup, toBackup } from "./library.ts";

test("draf yang disimpan ke file bisa dibuka lagi", async () => {
  const draft = emptyDraft();
  draft.identity.title = "Laporan uji";
  assert.deepEqual(fromBackup(await toBackup(draft).text()), draft);
});

test("file lain ditolak dengan pesan yang jelas", () => {
  assert.throws(() => fromBackup("bukan json"), /rusak/);
  assert.throws(() => fromBackup('{"a":1}'), /bukan file draf/);
});
