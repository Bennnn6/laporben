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
  [/^sasaran|^peserta|target pasar|karakteristik pengguna/i, guide("Siapa yang dituju, berapa jumlahnya, dan apa kebutuhannya?", "Kegiatan ini ditujukan untuk 100 mahasiswa tahun pertama.")],
  [/waktu dan tempat/i, guide("Kapan dan di mana dilaksanakan? Sebutkan tanggal, jam, dan lokasinya.", "Kegiatan dilaksanakan pada hari Sabtu, 14 Maret 2026, di …")],
  [/nama dan tema/i, guide("Apa nama kegiatannya, dan apa makna temanya?", "Kegiatan ini bernama …, dengan tema …")],
  [/susunan panitia/i, guide("Siapa saja panitianya, dan apa tugasnya? Bisa ditempel dari Excel.", "")],
  [/susunan acara|rangkaian kegiatan|program kerja/i, guide("Apa saja kegiatannya, kapan, dan siapa penanggung jawabnya? Isi satu kegiatan per baris.", "")],
  [/dokumentasi/i, guide("Unggah foto kegiatannya, lalu beri keterangan apa yang terjadi di foto itu.", "")],
  [/sumber dana|pemasukan/i, guide("Dari mana dananya, dan berapa jumlah tiap sumber? Bisa ditempel dari Excel.", "")],
  [/pengeluaran|modal awal/i, guide("Uangnya dipakai untuk apa saja, berapa jumlah dan harga satuannya? Bisa ditempel dari Excel.", "")],
  [/proyeksi pendapatan/i, guide("Berapa perkiraan penjualan dan pemasukan tiap bulan? Tulis angka dasarnya supaya bisa dicek.", "")],
  [/titik impas/i, guide("Setelah berapa penjualan modalnya kembali, dan bagaimana menghitungnya?", "Modal kembali setelah terjual … unit, dihitung dari …")],
  [/kendala/i, guide("Hambatan apa yang muncul, dan bagaimana diatasi? Tulis satu kendala per baris.", "Beberapa peserta datang terlambat sehingga acara mundur 20 menit.")],
  [/rekomendasi/i, guide("Apa yang sebaiknya dilakukan panitia berikutnya? Tulis satu rekomendasi per baris.", "Menyiapkan daftar hadir digital sebelum acara.")],
  [/permasalahan|analisis situasi/i, guide("Keadaan di lapangan seperti apa, dan masalah mana yang paling mendesak?", "Warga belum memilah sampah karena tempat sampah terpisah belum tersedia.")],
  [/kondisi masyarakat/i, guide("Apa mata pencaharian, pendidikan, dan kebiasaan warganya? Sebutkan sumber datanya.", "Sebagian besar warga bekerja sebagai petani.")],
  [/kronologi/i, guide("Apa yang terjadi, kapan, dan siapa yang terlibat? Tulis berurutan menurut waktu.", "Gangguan pertama kali dilaporkan pada …")],
  [/profil objek|objek pengamatan/i, guide("Apa atau siapa yang dibahas, dan kenapa dipilih?", "Objek yang dibahas adalah …, dipilih karena …")],
  [/identitas (jurnal|buku)/i, guide("Tulis judul, penulis, tahun, penerbit, dan jumlah halamannya. Satu keterangan per baris.", "")],
  [/ringkasan isi/i, guide("Apa pokok isinya? Tulis dengan kalimatmu sendiri, bukan menyalin.", "Buku ini membahas …")],
  [/kelebihan/i, guide("Apa yang dikerjakan dengan baik? Tulis satu kelebihan per baris dan sebutkan buktinya.", "Data yang dipakai berasal dari tiga lokasi berbeda.")],
  [/kekurangan/i, guide("Apa yang belum dibahas atau kurang meyakinkan? Tulis satu kekurangan per baris.", "Jumlah sampelnya hanya 10 responden.")],
  [/penelitian (lain|terdahulu|terkait)/i, guide("Siapa yang pernah meneliti hal serupa, apa hasilnya, dan apa bedanya denganmu?", "Penelitian sebelumnya hanya menguji di dalam ruangan, sedangkan …")],
  [/jenis penelitian/i, guide("Penelitiannya kuantitatif, kualitatif, atau eksperimen, dan kenapa cocok?", "Penelitian ini memakai metode kuantitatif karena …")],
  [/populasi/i, guide("Siapa populasinya, berapa sampelnya, dan bagaimana memilihnya?", "Sampel berjumlah 50 mahasiswa yang dipilih secara acak.")],
  [/pengumpulan data/i, guide("Datanya didapat dari mana, dengan alat apa, dan kapan?", "Data dikumpulkan lewat kuesioner daring selama dua minggu.")],
  [/analisis data/i, guide("Data diolah dengan cara atau rumus apa, dan memakai aplikasi apa?", "Data diolah dengan uji t memakai …")],
  [/luaran/i, guide("Apa hasil nyata yang diserahkan? Tulis satu luaran per baris.", "Satu purwarupa alat yang bisa dipakai.")],
  [/deskripsi usaha/i, guide("Usahanya menjual apa, kepada siapa, dan apa bedanya dengan yang sudah ada?", "Usaha ini menyediakan …")],
  [/visi dan misi/i, guide("Usaha ini ingin menjadi apa, dan langkah apa untuk mencapainya? Satu butir per baris.", "Menjadi pilihan utama mahasiswa untuk …")],
  [/pesaing/i, guide("Siapa pesaingnya, berapa harganya, dan apa kelebihannya dibanding usahamu?", "")],
  [/swot/i, guide("Isi kekuatan, kelemahan, peluang, dan ancaman. Satu hal per baris tabel.", "")],
  [/produk dan harga/i, guide("Produknya apa saja, berapa biaya membuatnya, dan berapa harga jualnya?", "Harga jual Rp15.000 dengan biaya bahan Rp8.000.")],
  [/pemasaran/i, guide("Lewat apa pembeli tahu produkmu, dan kapan dijalankan?", "Promosi dilakukan lewat Instagram dan bazar kampus.")],
  [/sejarah|bidang usaha/i, guide("Kapan perusahaannya berdiri, dan apa produk atau layanan utamanya?", "Perusahaan ini berdiri pada tahun …")],
  [/proses yang diamati/i, guide("Proses apa yang kamu lihat, dari bahan awal sampai jadi?", "Proses dimulai dari pemeriksaan bahan baku.")],
  [/daftar istilah/i, guide("Istilah dan singkatan apa yang perlu dijelaskan? Satu istilah per baris.", "")],
  [/perspektif produk/i, guide("Produknya berdiri sendiri atau bagian dari sistem lain? Terhubung dengan apa?", "Aplikasi ini terhubung dengan sistem akademik.")],
  [/fungsi produk/i, guide("Apa saja yang bisa dilakukan penggunanya? Tulis satu fungsi per baris.", "Mencari dan memesan ruang belajar.")],
  [/antarmuka/i, guide("Seperti apa tampilannya, dan pengguna berinteraksi dengan apa saja?", "Halaman utama menampilkan daftar ruang yang kosong.")],
  [/use case|basis data/i, guide("Unggah diagramnya, lalu jelaskan tiap bagiannya di paragraf bawahnya.", "")],
  [/dataset/i, guide("Datanya dari mana, berapa baris dan kolomnya, dan apa arti tiap kolom?", "")],
  [/pengolahan awal/i, guide("Apa yang dilakukan pada data sebelum dipakai? Tulis satu langkah per baris.", "Menghapus baris yang datanya kosong.")],
  [/pemilihan model/i, guide("Model apa yang dicoba, dan kenapa cocok untuk masalah ini?", "Random Forest dipilih karena …")],
  [/metrik/i, guide("Hasilnya dinilai dengan ukuran apa, dan apa artinya?", "Akurasi, presisi, dan recall dipakai karena …")],
  [/cakupan|kapasitas/i, guide("Berapa kebutuhan situsnya, dan bagaimana angka itu dihitung? Tampilkan rumus dan tabelnya.", "Jumlah situs dihitung dengan membagi luas wilayah dengan luas sel.")],
  [/^penutup$/i, guide("Rangkum harapan dan ucapan terima kasih dalam satu atau dua paragraf.", "Demikian proposal ini disusun. Kami berharap …")],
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
    /\bsaran\b/i,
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

/** Petunjuk umum dipakai kalau judulnya tidak dikenali. */
export const isSpecific = (found: Guide) => found !== FALLBACK;

export function guideFor(section: Pick<Section, "title">, chapter: Pick<Chapter, "title">): Guide {
  for (const title of [section.title, chapter.title]) {
    const match = title.trim() && GUIDES.find(([pattern]) => pattern.test(title));
    if (match) return match[1];
  }
  return FALLBACK;
}
