import { newId } from "./draft.ts";
import type { BlockOf } from "./types.ts";

export type ReadyTable = {
  id: string;
  name: string;
  detail: string;
  group: string;
  caption: string;
  headers: string[];
  /** Isi kolom pertama tiap baris. Angka berarti sekian baris kosong. */
  rows: string[] | number;
};

const ready = (
  group: string,
  id: string,
  name: string,
  detail: string,
  caption: string,
  headers: string,
  rows: string[] | number = 3,
): ReadyTable => ({ id, name, detail, group, caption, headers: headers.split(" | "), rows });

export const READY_TABLES: ReadyTable[] = [
  ready("Rencana", "jadwal", "Jadwal kegiatan", "Tandai minggu atau bulannya", "Jadwal kegiatan", "Kegiatan | Minggu 1 | Minggu 2 | Minggu 3 | Minggu 4", ["Persiapan", "Pelaksanaan", "Evaluasi", "Penyusunan laporan"]),
  ready("Rencana", "anggaran", "Anggaran biaya", "Total dihitung otomatis", "Rencana anggaran biaya", "Kebutuhan | Jumlah | Harga satuan (Rp) | Total (Rp)"),
  ready("Rencana", "alat-bahan", "Alat dan bahan", "Nama, spesifikasi, jumlah", "Alat dan bahan", "Nama | Spesifikasi | Jumlah"),
  ready("Rencana", "pembagian-tugas", "Pembagian tugas", "Siapa mengerjakan apa", "Pembagian tugas anggota", "Nama | NIM | Tugas"),
  ready("Rencana", "parameter", "Parameter perancangan", "Nilai masukan dan satuannya", "Parameter perancangan", "Parameter | Nilai | Satuan | Sumber"),

  ready("Analisis", "matriks", "Matriks keputusan", "Bobot, rating, dan peringkat dihitung otomatis", "Matriks keputusan pemilihan solusi", "Kriteria seleksi | Bobot | Rating A | Nilai A | Rating B | Nilai B | Rating C | Nilai C"),
  ready("Analisis", "perbandingan-solusi", "Perbandingan solusi", "Keunggulan, kekurangan, keterbatasan", "Perbandingan solusi yang sudah ada", "Solusi | Keunggulan | Kekurangan | Keterbatasan"),
  ready("Analisis", "penelitian-terdahulu", "Penelitian terdahulu", "Metode, hasil, dan bedanya", "Penelitian terdahulu", "Penulis dan tahun | Judul | Metode | Hasil | Perbedaan"),
  ready("Analisis", "swot", "Analisis SWOT", "Kekuatan sampai ancaman", "Analisis SWOT", "Aspek | Uraian", ["Kekuatan", "Kelemahan", "Peluang", "Ancaman"]),
  ready("Analisis", "risiko", "Analisis risiko", "Dampak dan cara mencegahnya", "Analisis risiko", "Risiko | Kemungkinan | Dampak | Pencegahan"),
  ready("Analisis", "variabel", "Definisi operasional", "Variabel, indikator, dan skala", "Definisi operasional variabel", "Variabel | Definisi | Indikator | Skala"),
  ready("Analisis", "aspek-masalah", "Analisis aspek masalah", "Ekonomi, lingkungan, dan lainnya", "Analisis masalah per aspek", "Aspek | Masalah | Data pendukung", ["Ekonomi", "Manufakturabilitas", "Keberlanjutan"]),

  ready("Pengujian", "spesifikasi", "Spesifikasi", "Nilai target dan dasarnya", "Spesifikasi solusi", "Spesifikasi | Nilai | Satuan | Dasar penentuan"),
  ready("Pengujian", "verifikasi", "Verifikasi spesifikasi", "Alat ukur dan cara mengukurnya", "Verifikasi spesifikasi", "Spesifikasi | Alat ukur | Cara pengukuran | Batas lulus"),
  ready("Pengujian", "black-box", "Pengujian fitur (black box)", "Hasil yang diharapkan dan kenyataannya", "Hasil pengujian fitur", "Fitur | Langkah uji | Hasil yang diharapkan | Hasil uji | Status"),
  ready("Pengujian", "data-percobaan", "Data percobaan", "Hasil ukur, acuan, dan selisihnya", "Data hasil percobaan", "Percobaan | Hasil ukur | Nilai acuan | Selisih | Galat (%)", ["1", "2", "3", "4", "5"]),
  ready("Pengujian", "evaluasi-model", "Evaluasi model", "Akurasi sampai F1-score", "Perbandingan hasil evaluasi model", "Model | Akurasi | Presisi | Recall | F1-score"),
  ready("Pengujian", "kuesioner", "Hasil kuesioner", "Skala 1 sampai 5", "Hasil kuesioner", "Pernyataan | 1 | 2 | 3 | 4 | 5 | Rata-rata"),
  ready("Pengujian", "observasi", "Lembar pengamatan", "Yang diamati dan hasilnya", "Hasil pengamatan", "Aspek yang diamati | Hasil pengamatan | Keterangan"),

  ready("Kegiatan", "acara", "Susunan acara", "Waktu dan penanggung jawab", "Susunan acara", "Waktu | Kegiatan | Penanggung jawab"),
  ready("Kegiatan", "panitia", "Susunan panitia", "Jabatan dan nama", "Susunan panitia", "Jabatan | Nama | NIM", ["Ketua", "Sekretaris", "Bendahara", "Acara", "Perlengkapan"]),
  ready("Kegiatan", "logbook", "Catatan harian (logbook)", "Tanggal, kegiatan, dan hasil", "Catatan harian kegiatan", "Tanggal | Kegiatan | Hasil | Kendala"),
  ready("Kegiatan", "program-kerja", "Program kerja", "Tujuan, sasaran, dan waktunya", "Program kerja", "Program | Tujuan | Sasaran | Waktu"),
  ready("Kegiatan", "pemasukan", "Pemasukan dana", "Total dihitung otomatis", "Pemasukan dana", "Sumber dana | Jumlah (Rp)"),
  ready("Kegiatan", "realisasi", "Realisasi anggaran", "Rencana dan kenyataannya", "Realisasi anggaran", "Kebutuhan | Rencana (Rp) | Realisasi (Rp) | Selisih (Rp)"),
  ready("Kegiatan", "notulen", "Hasil rapat", "Keputusan dan tindak lanjutnya", "Hasil rapat", "Pembahasan | Keputusan | Penanggung jawab | Tenggat"),

  ready("Umum", "identitas", "Tabel keterangan", "Dua kolom, misalnya identitas jurnal", "Identitas", "Keterangan | Isi", ["Judul", "Penulis", "Tahun", "Penerbit"]),
  ready("Umum", "istilah", "Daftar istilah", "Istilah dan artinya", "Daftar istilah", "Istilah | Arti"),
  ready("Umum", "kebutuhan", "Kebutuhan sistem", "Kode, uraian, prioritas", "Kebutuhan fungsional", "Kode | Kebutuhan | Prioritas", ["KF-01", "KF-02", "KF-03"]),
];

export const TABLE_GROUPS = [...new Set(READY_TABLES.map((item) => item.group))];

/** Tabel siap pakai dengan ID baru. */
export function readyTable(id: string): BlockOf<"table"> {
  const item = READY_TABLES.find((table) => table.id === id)!;
  const first = typeof item.rows === "number" ? Array<string>(item.rows).fill("") : item.rows;
  return {
    type: "table",
    id: newId("tabel"),
    caption: item.caption,
    source: "",
    headers: [...item.headers],
    rows: first.map((name) => [name, ...item.headers.slice(1).map(() => "")]),
  };
}

/** Tabel untuk template: judul kolomnya siap, isinya dan keterangannya masih kosong. */
export function blankTable(id: string): BlockOf<"table"> {
  const block = readyTable(id);
  return {
    ...block,
    caption: "",
    rows: block.rows.slice(0, 3).map((row) => row.map(() => "")),
  };
}
