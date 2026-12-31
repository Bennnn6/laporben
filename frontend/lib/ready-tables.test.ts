import assert from "node:assert/strict";
import { test } from "node:test";
import { READY_TABLES, readyTable } from "./ready-tables.ts";
import { calculate, chartText, parseNumber } from "./table.ts";

test("setiap tabel siap pakai muat di laporan", () => {
  assert.ok(READY_TABLES.length >= 20);
  assert.equal(new Set(READY_TABLES.map((item) => item.id)).size, READY_TABLES.length);
  for (const item of READY_TABLES) {
    const block = readyTable(item.id);
    assert.ok(block.headers.length >= 2 && block.headers.length <= 12, item.id);
    assert.ok(block.rows.every((row) => row.length === block.headers.length), item.id);
    assert.ok(block.caption, item.id);
  }
  assert.notEqual(readyTable("swot").id, readyTable("swot").id);
});

test("angka gaya Indonesia terbaca", () => {
  assert.deepEqual(
    ["Rp1.250.000", "0,5", "22%", "1.234,5", "0.75", "-40", "2 unit", "", "abc"].map(parseNumber),
    [1250000, 0.5, 22, 1234.5, 0.75, -40, 2, null, null],
  );
});

test("anggaran dihitung per baris dan dijumlah", () => {
  const headers = ["Kebutuhan", "Jumlah", "Harga satuan (Rp)", "Total (Rp)"];
  const rows = [
    ["ESP32", "2", "75.000", ""],
    ["Kabel", "3 m", "5.000", ""],
    ["", "", "", ""],
  ];
  const done = calculate(headers, rows);
  assert.deepEqual(done, [
    ["ESP32", "2", "75.000", "150.000"],
    ["Kabel", "3 m", "5.000", "15.000"],
    ["Total", "", "", "165.000"],
  ]);
  // Menghitung lagi memperbarui baris total yang sama.
  done![0][1] = "4";
  assert.equal(calculate(headers, done!)!.at(-1)![3], "315.000");
  assert.equal(calculate(headers, done!)!.length, 3);
});

test("kolom uang tanpa harga satuan cukup dijumlah", () => {
  assert.deepEqual(calculate(["Sumber dana", "Jumlah (Rp)"], [["Iuran", "500.000"], ["Sponsor", "1.000.000"]])?.at(-1), [
    "Total",
    "1.500.000",
  ]);
});

test("matriks keputusan CD-3 dihitung seperti contoh fakultas", () => {
  const block = readyTable("matriks");
  const rows = [
    ["Bahan ringan", "22%", "4", "", "5", "", "4", ""],
    ["Tahan panas", "13%", "3", "", "3", "", "2", ""],
    ["Tidak berkarat", "9%", "3", "", "4", "", "3", ""],
    ["Harga terjangkau", "17%", "5", "", "2", "", "4", ""],
    ["Mudah disimpan", "13%", "3", "", "5", "", "4", ""],
    ["Tidak mudah lepas", "22%", "2", "", "3", "", "2", ""],
    ["Pegangan nyaman", "4%", "2", "", "4", "", "3", ""],
  ];
  const done = calculate(block.headers, rows)!;
  assert.deepEqual(done[0], ["Bahan ringan", "22%", "4", "0,88", "5", "1,1", "4", "0,88"]);
  assert.deepEqual(done.slice(7), [
    ["Total nilai", "100%", "", "3,3", "", "3,66", "", "3,17"],
    ["Peringkat", "", "", "2", "", "1", "", "3"],
    ["Lanjutkan?", "", "", "Tidak", "", "Ya", "", "Tidak"],
  ]);
  assert.equal(calculate(block.headers, done)!.length, 10);
});

test("tabel tanpa hitungan dibiarkan", () => {
  assert.equal(calculate(["Nama", "Tugas"], [["Mahasiswa Satu", "Menulis"]]), null);
  assert.equal(calculate(["Nama", "Spesifikasi", "Jumlah"], [["Kabel", "5 m", "2"]]), null);
  assert.equal(calculate(["Kebutuhan", "Jumlah", "Harga", "Total"], [["", "", "", ""]]), null);
});

test("tabel angka bisa menjadi data grafik", () => {
  const headers = ["Percobaan", "Alat", "Acuan", "Catatan"];
  const rows = [
    ["1", "25,1", "25,0", "baik"],
    ["2", "30,2", "30,0", "baik"],
    ["Total", "55,3", "55", ""],
  ];
  assert.equal(chartText(headers, rows), "Percobaan; Alat; Acuan\n1; 25,1; 25,0\n2; 30,2; 30,0");
  assert.equal(chartText(["Nama", "Tugas"], [["A", "B"]]), null);
});

test("realisasi, galat, dan kuesioner ikut dihitung", () => {
  const money = calculate(readyTable("realisasi").headers, [["Konsumsi", "500.000", "450.000", ""], ["Sewa", "200.000", "250.000", ""]]);
  assert.deepEqual(money, [
    ["Konsumsi", "500.000", "450.000", "50.000"],
    ["Sewa", "200.000", "250.000", "-50.000"],
    ["Total", "700.000", "700.000", "0"],
  ]);
  assert.deepEqual(calculate(readyTable("data-percobaan").headers, [["1", "24,5", "25", "", ""]]), [
    ["1", "24,5", "25", "0,5", "2"],
  ]);
  assert.deepEqual(calculate(readyTable("kuesioner").headers, [["Mudah dipakai", "0", "0", "1", "2", "1", ""]]), [
    ["Mudah dipakai", "0", "0", "1", "2", "1", "4"],
  ]);
});
