import type { Chapter, Section } from "./types.ts";

export type Guide = {
  /** Pertanyaan yang perlu dijawab bagian ini. */
  ask: string;
  /** Contoh kalimat, tampil sebagai teks samar di isian. */
  example: string;
};

const guide = (ask: string, example: string): Guide => ({ ask, example });

/** Urutannya penting: yang lebih khusus didahulukan. Dicocokkan dengan judul subbab, lalu judul bab. */
const GUIDES: [RegExp, Guide][] = [
  [
    /latar belakang/i,
    guide(
      "Apa masalahnya, siapa yang terdampak, dan kenapa perlu dikerjakan sekarang?",
      "Suhu ruangan server perlu dijaga supaya perangkat tidak cepat rusak. Pemeriksaan manual sering terlambat karena …",
    ),
  ],
  [
    /rumusan/i,
    guide(
      "Pertanyaan apa yang dijawab laporan ini? Tulis satu pertanyaan per baris.",
      "Bagaimana merancang alat pemantau suhu berbasis ESP32?",
    ),
  ],
  [
    /target pemecahan/i,
    guide(
      "Apa yang harus selesai di akhir kegiatan? Tulis satu target per baris.",
      "Menyusun peta redaman jaringan di satu area layanan.",
    ),
  ],
  [
    /^tujuan/i,
    guide(
      "Apa yang ingin dicapai? Awali dengan kata kerja, satu tujuan per baris. Idealnya menjawab rumusan masalah.",
      "Merancang alat pemantau suhu yang mengirim data secara nirkabel.",
    ),
  ],
  [
    /ringkasan sistematika/i,
    guide(
      "Apa isi tiap bab? Cukup satu kalimat per bab.",
      "Bab I menjelaskan latar belakang penugasan. Bab II …",
    ),
  ],
  [
    /jadwal|penjadwalan/i,
    guide(
      "Kegiatan apa saja, dan minggu atau bulan ke berapa dikerjakan? Isi satu kegiatan per baris.",
      "",
    ),
  ],
  [
    /anggaran/i,
    guide("Barang apa yang dibeli, berapa jumlah dan harganya? Bisa ditempel dari Excel.", ""),
  ],
  [
    /batasan/i,
    guide(
      "Apa yang tidak dibahas, dan kondisi apa yang dianggap tetap? Tulis satu batasan per baris.",
      "Pengujian hanya dilakukan di dalam ruangan.",
    ),
  ],
  [
    /^manfaat/i,
    guide(
      "Siapa yang terbantu oleh hasilnya, dan untuk apa? Tulis satu manfaat per baris.",
      "Memberi gambaran kebutuhan perangkat untuk ruangan sejenis.",
    ),
  ],
  [
    /^tahapan/i,
    guide(
      "Apa urutan pengerjaannya dari pengumpulan data sampai hasil akhir? Tambahkan diagram alir kalau ada.",
      "Perancangan dimulai dari pengumpulan data, lalu perhitungan, simulasi, dan evaluasi.",
    ),
  ],
  [
    /^wilayah|profil wilayah|data area/i,
    guide(
      "Di mana lokasinya, seberapa luas, dan berapa penduduk atau penggunanya? Tampilkan peta dan tabel datanya.",
      "Wilayah perencanaan mencakup tiga kecamatan dengan luas total …",
    ),
  ],
  [
    /^perhitungan|perhitungan$|link budget|capacity planning|coverage planning/i,
    guide(
      "Rumus apa yang dipakai, berapa nilai masukannya, dan berapa hasilnya? Pakai blok Rumus, lalu rangkum di tabel.",
      "Kebutuhan kapasitas dihitung dengan persamaan berikut:",
    ),
  ],
  [
    /simulasi/i,
    guide(
      "Perangkat lunak dan pengaturan apa yang dipakai, lalu apakah hasilnya memenuhi target?",
      "Simulasi dilakukan dengan pengaturan pada tabel berikut.",
    ),
  ],
  [
    /verifikasi/i,
    guide(
      "Bagaimana cara membuktikan spesifikasinya terpenuhi, dan berapa batas lulusnya?",
      "Akurasi diuji dengan membandingkan 30 pembacaan terhadap alat acuan.",
    ),
  ],
  [
    /spesifikasi|karakteristik produk/i,
    guide(
      "Berapa nilai yang harus dicapai, dan dalam satuan apa?",
      "Alat harus membaca suhu 0 sampai 50 °C dengan selisih paling besar 0,5 °C.",
    ),
  ],
  [
    /kebutuhan/i,
    guide(
      "Apa yang harus bisa dilakukan sistemnya? Tulis satu kebutuhan per baris.",
      "Sistem mengirim peringatan saat suhu melewati batas.",
    ),
  ],
  [
    /aspek/i,
    guide(
      "Dari sisi ini, apa pengaruhnya terhadap masalah atau solusinya? Sebutkan data kalau ada.",
      "Biaya perbaikan perangkat lebih besar daripada biaya pemasangan sensor karena …",
    ),
  ],
  [
    /kriteria/i,
    guide(
      "Apa saja ukuran untuk memilih solusi, dan seberapa penting masing-masing?",
      "Biaya pembuatan",
    ),
  ],
  [
    /matriks/i,
    guide("Berapa nilai tiap solusi untuk setiap kriteria? Bisa ditempel dari Excel.", ""),
  ],
  [
    /solusi|alternatif|gagasan/i,
    guide(
      "Bagaimana cara kerja solusinya, apa kelebihannya, dan apa kekurangannya?",
      "Solusi ini memakai sensor yang terhubung ke ESP32. Kelebihannya …",
    ),
  ],
  [
    /alat dan bahan/i,
    guide(
      "Alat dan bahan apa yang dipakai, dan berapa jumlahnya? Tulis satu per baris.",
      "Multimeter digital, 1 buah",
    ),
  ],
  [
    /diagram|struktur organisasi|desain umum/i,
    guide("Unggah gambarnya, lalu jelaskan tiap bagiannya di paragraf bawahnya.", ""),
  ],
  [
    /fungsi dan fitur/i,
    guide(
      "Apa saja yang bisa dilakukan sistemnya? Tulis satu fitur per baris.",
      "Menampilkan suhu terbaru di ponsel.",
    ),
  ],
  [
    /perangkat keras|rancangan sistem|konsep sistem|desain|rancangan|sistem yang akan/i,
    guide(
      "Komponen apa saja yang dipakai, dan bagaimana data mengalir dari masukan ke keluaran?",
      "Sensor membaca suhu, lalu ESP32 mengirim hasilnya ke server melalui WiFi.",
    ),
  ],
  [
    /perangkat lunak/i,
    guide(
      "Program ini menerima apa, memprosesnya bagaimana, dan menghasilkan apa?",
      "Program membaca sensor setiap 10 detik, lalu mengirim hasilnya ke basis data.",
    ),
  ],
  [
    /alur|prosedur|langkah|metod|proses|skema|kalibrasi/i,
    guide(
      "Apa yang dilakukan dari awal sampai akhir, dan dengan pengaturan apa? Tulis berurutan supaya orang lain bisa mengulanginya.",
      "Merangkai ESP32 dengan sensor DHT22.",
    ),
  ],
  [
    /teori|tinjauan pustaka|informasi pendukung/i,
    guide(
      "Konsep apa yang perlu dipahami pembaca sebelum bab berikutnya? Jelaskan satu konsep per paragraf dan cantumkan sumbernya.",
      "DHT22 adalah sensor suhu dan kelembapan dengan keluaran digital.",
    ),
  ],
  [
    /profil/i,
    guide(
      "Perusahaannya bergerak di bidang apa, sejak kapan, dan apa layanannya?",
      "PT Contoh Nusantara bergerak di bidang jaringan telekomunikasi sejak …",
    ),
  ],
  [
    /lokasi|lingkup/i,
    guide(
      "Di unit mana kamu bekerja, dan apa saja tanggung jawabnya?",
      "Penempatan berada di unit Access Maintenance, dengan tugas …",
    ),
  ],
  [
    /analisis|pembahasan|kritis/i,
    guide(
      "Kenapa hasilnya seperti itu, apakah sesuai teori, dan apa penyebab selisihnya?",
      "Selisih bertambah seiring naiknya suhu karena …",
    ),
  ],
  [
    /hasil|data|kegiatan|implementasi|pengujian|subsistem/i,
    guide(
      "Apa yang didapat? Tampilkan tabel atau gambar, lalu sebutkan angka terpentingnya.",
      "Selisih terbesar antara alat dan termometer acuan adalah …",
    ),
  ],
  [
    /kesimpulan|simpulan/i,
    guide(
      "Apa jawaban singkat untuk tiap rumusan masalah? Sebutkan angkanya, jangan menambah hal baru.",
      "Alat berhasil mengirim data setiap 10 detik.",
    ),
  ],
  [
    /saran/i,
    guide(
      "Apa yang sebaiknya diperbaiki atau dilanjutkan orang berikutnya? Tulis satu saran per baris.",
      "Menambah notifikasi saat suhu melewati batas.",
    ),
  ],
  [
    /pokok bahasan/i,
    guide(
      "Apa saja hal utama yang dibahas? Jelaskan satu hal per paragraf.",
      "Pokok bahasan pertama adalah …",
    ),
  ],
];

const FALLBACK = guide(
  "Apa yang perlu diketahui pembaca di bagian ini? Mulai dari hal terpenting, lalu jelaskan alasannya.",
  "Tulis atau tempel teks di sini.",
);

export function guideFor(section: Pick<Section, "title">, chapter: Pick<Chapter, "title">): Guide {
  for (const title of [section.title, chapter.title]) {
    const match = title.trim() && GUIDES.find(([pattern]) => pattern.test(title));
    if (match) return match[1];
  }
  return FALLBACK;
}
