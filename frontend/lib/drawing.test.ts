import assert from "node:assert/strict";
import { test } from "node:test";
import { draw, DRAWINGS, readDrawing, type Drawing } from "./drawing.ts";

const make = (kind: Drawing["kind"], text: string, extra: Partial<Drawing> = {}): Drawing => ({
  kind,
  text,
  shape: "batang",
  axis: "",
  ...extra,
});
const words = (svg: string) =>
  [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((match) => match[1]).join(" ");

test("contoh tiap jenis bisa digambar dan muat di kertas", () => {
  for (const item of DRAWINGS) {
    const { svg, width, height } = draw(make(item.kind, item.example));
    assert.ok(svg.startsWith("<svg"), item.kind);
    assert.ok(width >= 700 && width <= 1200, `${item.kind} lebar ${width}`);
    assert.ok(height > 80 && height <= width, `${item.kind} tinggi ${height}`);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/, item.kind);
  }
});

test("teks pengguna aman di dalam gambar", () => {
  const { svg } = draw(make("alir", "Mulai\nSuhu < 30 & \"aman\"\nSelesai"));
  assert.match(svg, /&lt; 30 &amp;/);
  assert.doesNotMatch(svg, /< 30/);
});

test("diagram alir mengenali keputusan dan arah kembali", () => {
  const { svg } = draw(make("alir", "Mulai\nBaca suhu\nSuhu normal? tidak ke 2\nSelesai"));
  assert.match(words(svg), /Ya/);
  assert.match(words(svg), /Tidak/);
  assert.match(words(svg), /Suhu normal\?/);
  assert.doesNotMatch(words(svg), /tidak ke 2/);
  assert.throws(() => draw(make("alir", "Mulai\nBenar? tidak ke 9")), /langkah 9/);
});

test("alur panjang dilanjutkan di kolom berikutnya", () => {
  const steps = Array.from({ length: 18 }, (_, i) => `Langkah ${i + 1}`).join("\n");
  const { width, height } = draw(make("alir", `${steps}\nCocok? tidak ke 2`));
  assert.ok(height <= width);
});

test("grafik memakai angka gaya Indonesia", () => {
  const text = "Hari; Alat; Acuan\nSenin; 25,5; 25\nSelasa; 1.250; 1.200";
  for (const shape of ["batang", "garis"] as const) {
    const shown = words(draw(make("grafik", text, { shape, axis: "Suhu (°C)" })).svg);
    for (const word of ["Senin", "Alat", "Acuan", "Suhu (°C)", "1.250"]) assert.ok(shown.includes(word), `${shape} ${word}`);
  }
  const pie = words(draw(make("grafik", "Jenis; Jumlah\nA; 1\nB; 3", { shape: "lingkaran" })).svg);
  assert.match(pie, /25%/);
  assert.match(pie, /75%/);
});

test("kesalahan isi dijelaskan dengan bahasa biasa", () => {
  assert.throws(() => draw(make("grafik", "Hari; Suhu\nSenin; panas")), /Senin.*angka/);
  assert.throws(() => draw(make("grafik", "Hari")), /baris/);
  assert.throws(() => draw(make("grafik", "A; B\nx; -1\ny; 2", { shape: "lingkaran" })), /negatif/);
  assert.throws(() => draw(make("jadwal", "Survei")), /Survei/);
  assert.throws(() => draw(make("alir", "")), /Tulis/);
});

test("resep gambar bisa dibuka lagi, yang rusak diabaikan", () => {
  const drawing = make("blok", "A\nB");
  assert.deepEqual(readDrawing(JSON.stringify(drawing)), drawing);
  assert.equal(readDrawing("{"), null);
  assert.equal(readDrawing('{"kind":"lain"}'), null);
  assert.equal(readDrawing(null), null);
});
