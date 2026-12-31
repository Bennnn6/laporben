import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FEATURES, searchFeatures } from "./features.ts";

const all = FEATURES.flatMap(({ items }) => items);

test("setiap fitur di panduan punya tempat di editor", () => {
  const source = ["workspace.tsx", "steps.tsx", "paper/toolbar.tsx"]
    .map((name) => readFileSync(`components/${name}`, "utf8"))
    .join("\n");
  for (const { spot, step } of all)
    if (step) assert.equal(spot, step);
    else assert.match(source, new RegExp(`(?:data-fitur|spot)=(?:"|\\{[^}]*")${spot}"`), spot);
});

test("fitur bisa dicari dari gunanya", () => {
  const names = searchFeatures("excel").flatMap(({ items }) => items.map(({ id }) => id));
  assert.deepEqual(names, ["tabel"]);
  assert.equal(new Set(all.map(({ id }) => id)).size, all.length);
});
