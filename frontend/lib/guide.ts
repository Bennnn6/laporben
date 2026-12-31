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
  [/^pendahuluan$/i, guide("Apa topiknya, kenapa penting, dan apa yang akan kamu bahas?", "Setiap hari, mahasiswa menghabiskan waktu …")],
  [/alat ukur$/i, guide("Alat apa yang dipakai, dan apa merek atau spesifikasinya? Satu alat per baris.", "")],
  [/cara memasang/i, guide("Apa langkah memasangnya? Tulis satu langkah per baris, mulai dengan kata kerja.", "Unduh berkasnya dari …")],
  [/^alat$|^bahan$/i, guide("Apa saja yang dipakai, berapa jumlah atau ukurannya? Tulis satu per baris.", "Gelas ukur 100 mL, 1 buah")],
  [/kerangka berpikir|kerangka pemikiran/i, guide("Bagaimana teori dan variabelnya saling terhubung? Buat diagramnya, lalu jelaskan di bawahnya.", "")],
  [/^hipotesis/i, guide("Apa dugaan sementaramu? Tulis satu hipotesis per baris.", "H1: Harga berpengaruh terhadap keputusan pembelian.")],
  [/uji hipotesis|uji prasyarat/i, guide("Berapa hasil ujinya, dan apa artinya dibanding batas yang dipakai?", "Nilai signifikansi 0,03 lebih kecil dari 0,05, jadi H1 diterima.")],
  [/definisi operasional/i, guide("Apa arti tiap variabel di penelitian ini, dan bagaimana mengukurnya? Satu variabel per baris.", "")],
  [/definisi istilah/i, guide("Istilah apa yang perlu disamakan artinya? Satu istilah per baris.", "")],
  [/uji instrumen/i, guide("Bagaimana memastikan alat ukurnya sah dan konsisten?", "Kuesioner diuji kepada 30 orang dengan uji validitas dan reliabilitas.")],
  [/instrumen penelitian|^kuesioner$|lembar validasi|lembar pengamatan|pedoman wawancara/i, guide("Tempel daftar pertanyaan atau lembar yang dipakai saat mengambil data.", "")],
  [/fokus penelitian/i, guide("Hal apa yang diteliti lebih dalam, dan apa yang sengaja tidak dibahas?", "Penelitian ini berfokus pada cara mahasiswa mengatur waktu belajar.")],
  [/lokasi penelitian/i, guide("Di mana penelitiannya, dan kenapa tempat itu dipilih?", "Penelitian dilakukan di …, karena …")],
  [/subjek/i, guide("Siapa yang diteliti, berapa orang, dan bagaimana memilihnya?", "Informan berjumlah 6 orang yang dipilih karena …")],
  [/keabsahan/i, guide("Bagaimana kamu memastikan datanya bisa dipercaya?", "Jawaban informan dibandingkan dengan dokumen dan hasil pengamatan.")],
  [/gambaran umum|deskripsi data/i, guide("Seperti apa objek atau datanya secara umum? Sebutkan jumlah, rentang, dan rata-ratanya.", "Responden berjumlah 50 orang, 60% di antaranya perempuan.")],
  [/^temuan penelitian/i, guide("Apa saja yang ditemukan di lapangan? Bahas satu temuan per paragraf, dengan kutipan informan kalau ada.", "Temuan pertama adalah …")],
  [/rancangan penelitian|model pengembangan/i, guide("Rancangan atau model apa yang dipakai, dan apa tahapnya?", "Penelitian ini memakai model ADDIE yang terdiri atas lima tahap.")],
  [/uji coba produk/i, guide("Siapa yang mencoba produknya, dan apa yang dinilai?", "Produk diuji kepada 20 siswa kelas X.")],
  [/hasil validasi/i, guide("Berapa nilai dari tiap ahli, dan apa masukannya?", "")],
  [/pertanyaan penelitian/i, guide("Apa yang ingin dijawab dari artikel-artikel itu? Satu pertanyaan per baris.", "Metode apa yang paling sering dipakai untuk …?")],
  [/strategi pencarian/i, guide("Cari di mana, dengan kata kunci apa, dan tahun berapa?", "Artikel dicari di Google Scholar dengan kata kunci …, tahun 2021 sampai 2026.")],
  [/pemilihan artikel/i, guide("Artikel seperti apa yang dipakai, dan mana yang disisihkan?", "")],
  [/penyaringan artikel/i, guide("Berapa artikel di tiap tahap? Buat diagram alirnya, lalu jelaskan di bawahnya.", "")],
  [/hasil pencarian/i, guide("Berapa artikel yang ditemukan, dan berapa yang akhirnya dibahas?", "Dari 120 artikel, 15 memenuhi kriteria.")],
  [/ringkasan artikel/i, guide("Apa metode dan hasil tiap artikel? Isi satu artikel per baris.", "")],
  [/identifikasi masalah/i, guide("Masalah apa saja yang terlihat di lapangan? Tulis satu masalah per baris.", "Nilai rata-rata kelas masih di bawah batas tuntas.")],
  [/siklus penelitian/i, guide("Apa yang dilakukan di tiap siklus? Buat diagramnya, lalu jelaskan perencanaan, tindakan, pengamatan, dan refleksinya.", "")],
  [/indikator keberhasilan/i, guide("Kapan tindakannya dianggap berhasil? Sebutkan angkanya.", "Tindakan berhasil kalau 75% siswa mencapai nilai 75.")],
  [/kondisi awal/i, guide("Bagaimana keadaannya sebelum tindakan? Sebutkan nilai atau hasil pengamatannya.", "Sebelum tindakan, 12 dari 30 siswa sudah tuntas.")],
  [/antarsiklus/i, guide("Apa yang berubah dari kondisi awal sampai siklus terakhir? Grafik batang cocok di sini.", "")],
  [/hasil siklus/i, guide("Apa yang dilakukan, bagaimana hasilnya, dan apa yang perlu diperbaiki di siklus berikutnya?", "Pada siklus ini, jumlah siswa yang tuntas naik menjadi …")],
  [/^pengamatan |seremonial|kokurikuler|praktik baik/i, guide("Apa yang kamu lihat, apa nilai yang bisa dipelajari, dan apa ide pengembangannya?", "Sekolah membiasakan membaca 15 menit sebelum pelajaran dimulai.")],
  [/kultur sekolah/i, guide("Apa arti kultur sekolah, dan apa saja yang termasuk di dalamnya? Cantumkan sumbernya.", "")],
  [/profil sekolah/i, guide("Di mana sekolahnya, berapa siswa dan gurunya, dan apa fasilitasnya?", "Sekolah ini memiliki 240 siswa dan 18 guru.")],
  [/identitas modul/i, guide("Tulis mata pelajaran, kelas, topik, dan lama waktunya. Satu keterangan per baris.", "")],
  [/kompetensi awal/i, guide("Apa yang harus sudah dikuasai peserta didik sebelum mulai?", "Peserta didik sudah mengenal pecahan sederhana.")],
  [/sarana|media dan alat/i, guide("Apa saja yang perlu disiapkan? Tulis satu per baris.", "Proyektor")],
  [/pemahaman bermakna/i, guide("Apa gunanya materi ini di kehidupan sehari-hari?", "Pecahan dipakai saat membagi makanan sama rata.")],
  [/langkah pembelajaran|kegiatan penyuluhan/i, guide("Apa yang dilakukan di pembuka, inti, dan penutup? Sebutkan lama waktunya.", "")],
  [/penilaian pembelajaran|cara evaluasi/i, guide("Bagaimana kamu tahu tujuannya tercapai, dan apa ukurannya?", "Peserta menjawab 5 soal, dan 80% harus benar.")],
  [/konsep penyakit/i, guide("Apa pengertian, penyebab, tanda, dan penanganannya? Cantumkan sumbernya.", "")],
  [/konsep asuhan/i, guide("Apa saja tahap asuhan untuk kasus ini menurut teori?", "")],
  [/^pengkajian/i, guide("Apa keluhan utama, riwayat, dan hasil pemeriksaannya? Tulis pasien dengan inisial.", "Tn. A, 54 tahun, datang dengan keluhan …")],
  [/analisis data pasien/i, guide("Kelompokkan data dari pasien dan hasil pemeriksaan, lalu tulis penyebab dan masalahnya.", "")],
  [/diagnosis keperawatan/i, guide("Apa masalah keperawatannya? Urutkan dari yang paling mendesak.", "")],
  [/intervensi/i, guide("Untuk tiap diagnosis, apa tujuan dan rencana tindakannya?", "")],
  [/implementasi dan evaluasi/i, guide("Tindakan apa yang dilakukan, kapan, dan bagaimana hasilnya?", "")],
  [/soal/i, guide("Salin soal atau perintahnya di sini.", "")],
  [/penjelasan program/i, guide("Bagaimana jalannya program, dan apa fungsi bagian terpentingnya?", "Program meminta dua angka, lalu fungsi hitung() menjumlahkannya.")],
  [/tampilan/i, guide("Unggah tangkapan layarnya, lalu jelaskan apa yang terlihat.", "")],
  [/kode program|skrip sql/i, guide("Tempel kode lengkapnya, atau tulis alamat repositorinya.", "")],
  [/rangkaian/i, guide("Gambar atau unggah rangkaiannya, lalu jelaskan sambungannya.", "")],
  [/grafik hasil|gambar pengamatan|perkembangan/i, guide("Tampilkan datanya sebagai grafik atau foto, lalu sebutkan pola yang terlihat.", "")],
  [/argumen utama/i, guide("Apa pendapatmu, dan apa alasan terkuatnya?", "Kuliah daring sebaiknya tetap ada karena …")],
  [/bukti pendukung/i, guide("Data, contoh, atau pendapat ahli apa yang mendukung? Cantumkan sumbernya.", "")],
  [/pendapat yang berbeda/i, guide("Apa alasan orang yang tidak setuju, dan bagaimana jawabanmu?", "Sebagian orang menilai …, tetapi …")],
  [/^isi$/i, guide("Apa pendapatmu, dan apa alasannya?", "")],
  [/narasumber/i, guide("Siapa narasumbernya, apa pekerjaannya, dan kenapa dipilih?", "Narasumber adalah pemilik usaha yang sudah berjalan 10 tahun.")],
  [/daftar pertanyaan/i, guide("Apa saja yang ditanyakan? Tulis satu pertanyaan per baris.", "Sejak kapan usaha ini berjalan?")],
  [/ringkasan jawaban/i, guide("Apa inti jawabannya? Kelompokkan menurut topik.", "Menurut narasumber, tantangan terbesarnya adalah …")],
  [/transkrip wawancara/i, guide("Tempel tanya jawab lengkapnya di sini.", "")],
  [/responden/i, guide("Siapa saja yang menjawab? Tampilkan jumlahnya menurut umur, kelas, atau kelompok lain.", "")],
  [/hasil kuesioner/i, guide("Berapa orang yang memilih tiap jawaban? Rata-ratanya bisa dihitung otomatis.", "")],
  [/^konsep utama|^topik diskusi/i, guide("Apa hal terpenting yang dibahas? Jelaskan dengan kalimatmu sendiri.", "")],
  [/contoh penerapan|contoh penggunaan/i, guide("Beri satu contoh nyata, lalu jelaskan hubungannya dengan materi.", "")],
  [/tanya jawab/i, guide("Siapa bertanya apa, dan apa jawabannya? Satu pertanyaan per baris.", "")],
  [/^ringkasan$/i, guide("Apa masalahnya, apa pilihannya, dan apa saranmu? Tulis dalam satu paragraf.", "")],
  [/pihak yang terlibat|para pihak/i, guide("Siapa saja yang terlibat, dan apa kepentingannya?", "")],
  [/kebijakan yang berlaku|peraturan yang berlaku/i, guide("Aturan apa yang mengatur hal ini? Sebutkan nomor, tahun, dan pasalnya.", "")],
  [/^pilihan \d/i, guide("Apa isi pilihan ini, apa untungnya, dan apa risikonya?", "")],
  [/perbandingan pilihan/i, guide("Mana yang lebih baik dari sisi biaya, dampak, dan kemudahan?", "")],
  [/doktrin/i, guide("Apa pendapat ahli atau putusan sebelumnya tentang hal serupa?", "")],
  [/rasio/i, guide("Rasio apa yang dihitung, dengan rumus apa, dan apa artinya?", "Rasio lancar dihitung dengan membagi aset lancar dengan utang lancar.")],
  [/ringkasan laporan keuangan|^laporan keuangan$|kondisi keuangan/i, guide("Berapa angka pokoknya tiap periode? Sebutkan juga satuannya.", "")],
  [/lokasi usaha/i, guide("Di mana usahanya, dan kenapa tempat itu cocok?", "Lokasi dipilih karena dekat kampus dan mudah dijangkau.")],
  [/peralatan/i, guide("Alat apa yang harus dibeli, berapa jumlah dan harganya?", "")],
  [/perizinan/i, guide("Izin apa yang diperlukan, dan bagaimana mengurusnya?", "")],
  [/penilaian kelayakan/i, guide("Kapan modalnya kembali, dan apakah usahanya layak dijalankan? Tampilkan hitungannya.", "")],
  [/tujuan mulia/i, guide("Masalah sosial atau lingkungan apa yang ingin diselesaikan lewat usaha ini?", "Usaha ini ingin mengurangi limbah kain di …")],
  [/konsumen potensial/i, guide("Siapa calon pembelinya, apa masalahnya, dan seberapa besar pasarnya?", "")],
  [/^produk$/i, guide("Apa produknya, apa keunikannya, dan masalah apa yang diselesaikan?", "")],
  [/sumber daya/i, guide("Siapa saja timnya, apa keahliannya, dan siapa mitranya?", "")],
  [/foto produk|bukti pendukung|sertifikat|dokumentasi lapangan/i, guide("Unggah berkas atau fotonya, lalu beri keterangan singkat.", "")],
  [/bidang yang diminati/i, guide("Bidang atau unit apa yang ingin dipelajari, dan kenapa?", "")],
  [/data peserta/i, guide("Siapa saja yang ikut, dan apa bidang yang diminati?", "")],
  [/paket sponsor/i, guide("Apa saja paketnya, berapa nilainya, dan apa yang didapat sponsor?", "")],
  [/keuntungan sponsor/i, guide("Apa keuntungan untuk sponsor? Tulis satu per baris.", "Logo tampil di spanduk utama dan semua unggahan media sosial.")],
  [/cara bekerja sama/i, guide("Siapa yang dihubungi, dan bagaimana langkahnya?", "")],
  [/deskripsi proyek|tentang produk/i, guide("Apa yang dibuat, untuk siapa, dan masalah apa yang diselesaikan?", "")],
  [/kompetensi yang didapat/i, guide("Kemampuan apa yang bertambah? Tulis satu per baris dan sebutkan buktinya.", "Bisa memasang dan menguji kabel fiber.")],
  [/kaitan dengan mata kuliah/i, guide("Mata kuliah apa yang terpakai, dan di pekerjaan yang mana?", "")],
  [/materi pembelajaran/i, guide("Materi apa yang dipelajari tiap minggu? Satu materi per baris.", "")],
  [/adaptasi teknologi/i, guide("Teknologi apa yang diperkenalkan, dan bagaimana tanggapannya?", "")],
  [/^minggu \d|catatan kegiatan|^logbook$/i, guide("Apa yang dikerjakan tiap hari, dan apa hasilnya? Satu tanggal per baris.", "")],
  [/ringkasan kemajuan|capaian/i, guide("Apa yang sudah selesai, dan berapa persen dari target?", "")],
  [/penggunaan dana/i, guide("Uangnya dipakai untuk apa, dan berapa selisihnya dari rencana? Selisih dan totalnya bisa dihitung otomatis.", "")],
  [/rencana berikutnya/i, guide("Apa yang dikerjakan setelah ini, dan kapan selesai?", "")],
  [/^agenda/i, guide("Apa saja yang dibahas? Tulis satu hal per baris.", "")],
  [/pembahasan rapat/i, guide("Apa pendapat yang muncul di rapat? Bahas satu agenda per paragraf.", "")],
  [/tindak lanjut/i, guide("Apa keputusannya, siapa yang mengerjakan, dan kapan tenggatnya?", "")],
  [/ruang lingkup/i, guide("Apa yang dibahas, dan apa yang tidak?", "Laporan ini hanya membahas jaringan di Gedung A.")],
  [/^lokasi$|peta lokasi/i, guide("Di mana tempatnya, dan apa batas wilayahnya? Tambahkan peta kalau ada.", "")],
  [/topologi/i, guide("Perangkat apa saja yang terhubung, dan lewat apa? Buat diagram bloknya, lalu jelaskan.", "")],
  [/lalu lintas/i, guide("Apa yang terlihat di jaringan? Sebutkan alamat, jumlah paket, dan waktunya.", "")],
  [/daftar temuan/i, guide("Apa masalahnya, seberapa besar dampaknya, dan bagaimana mencegahnya?", "")],
  [/rekomendasi perbaikan|usulan perbaikan/i, guide("Apa yang harus diubah, dan mana yang didahulukan?", "")],
  [/erd|relasi entitas/i, guide("Data apa saja yang disimpan, dan bagaimana hubungannya? Unggah ERD-nya, lalu jelaskan.", "")],
  [/normalisasi/i, guide("Bagaimana tabelnya dipecah supaya datanya tidak berulang?", "")],
  [/struktur tabel/i, guide("Apa nama kolom, tipe data, dan kuncinya? Satu kolom per baris.", "")],
  [/query/i, guide("Perintah apa yang dijalankan, dan apa hasilnya?", "")],
  [/titik ukur/i, guide("Di mana saja titik pengukurannya? Tandai di peta, lalu jelaskan alasannya.", "")],
  [/catatan cacat/i, guide("Kesalahan apa yang ditemukan, dan apakah sudah diperbaiki?", "")],
  [/masalah dan solusi/i, guide("Masalah apa yang sering muncul, dan bagaimana mengatasinya? Satu masalah per baris.", "")],
  [/karakteristik pengguna/i, guide("Siapa penggunanya, dan apa kebiasaannya?", "")],
  [/produk sejenis/i, guide("Produk apa yang sudah ada, dan apa kelebihan serta kekurangannya?", "")],
  [/ide dan konsep/i, guide("Apa gagasan utamanya, dan dari mana asalnya?", "")],
  [/sketsa|desain akhir/i, guide("Unggah gambarnya, lalu jelaskan bagian yang penting.", "")],
  [/warna, bentuk/i, guide("Kenapa memilih warna, bentuk, dan bahan itu?", "")],
  [/prototipe/i, guide("Bagaimana prototipenya dibuat, dan apa yang bisa dicoba?", "")],
  [/tanggapan pengguna/i, guide("Berapa nilai dari pengguna, dan apa masukannya?", "")],
  [/sebab akibat/i, guide("Apa saja penyebab masalahnya? Buat diagram tulang ikannya, lalu jelaskan.", "")],
  [/rancangan proses|alur proses kerja/i, guide("Apa urutan kerjanya? Buat diagram alirnya, lalu jelaskan.", "")],
  [/lembar kerja|bahan bacaan|materi penyuluhan|rencana pembelajaran|hasil olah data/i, guide("Tempel isi lengkapnya di sini.", "")],
  [/dasar penentuan/i, guide("Dari mana angka spesifikasinya? Pakai aturan pemerintah, standar industri, produk yang sudah ada, pustaka, atau wawancara.", "Batas suhu diambil dari standar …")],
  [/perbandingan solusi/i, guide("Apa keunggulan, kekurangan, dan keterbatasan tiap solusi yang sudah ada? Isi satu solusi per baris.", "")],
  [/solusi yang ada/i, guide("Solusi apa yang sudah ada untuk masalah ini, dan apa yang masih kurang darinya?", "Beberapa gedung memakai penguat sinyal, tetapi …")],
  [/^solusi [a-c]$/i, guide("Apa dasar pemilihannya, fitur utamanya, dan cara memakainya? CD-3 meminta minimal tiga alternatif.", "")],
  [/^analisis masalah/i, guide("Dari sisi teknis, apa penyebab masalahnya? Bahas masalahnya dulu, bukan solusinya.", "Penyebab utamanya adalah …")],
  [/cara pengukuran/i, guide("Untuk tiap spesifikasi, apa alat ukurnya dan bagaimana mengukurnya?", "")],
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
  [/use case|basis data/i, guide("Buat diagramnya di sini atau unggah gambarnya, lalu jelaskan tiap bagiannya di bawahnya.", "")],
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
    guide("Barang apa yang dibeli, berapa jumlah dan harganya? Totalnya bisa dihitung otomatis.", ""),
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
    guide("Berapa bobot dan rating tiap solusi? Nilai, total, dan peringkatnya bisa dihitung otomatis.", ""),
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
    guide("Buat diagramnya di sini atau unggah gambarnya, lalu jelaskan tiap bagiannya di bawahnya.", ""),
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

const APPENDIX = guide(
  "Taruh berkas pendukung di sini: data mentah, kode program, surat, atau foto. Sebut lampiran ini di bab yang membahasnya.",
  "",
);

export function guideFor(
  section: Pick<Section, "title">,
  chapter: Pick<Chapter, "title"> & Partial<Pick<Chapter, "role">>,
): Guide {
  for (const title of [section.title, chapter.title]) {
    const match = title.trim() && GUIDES.find(([pattern]) => pattern.test(title));
    if (match) return match[1];
  }
  return chapter.role === "appendix" ? APPENDIX : FALLBACK;
}
