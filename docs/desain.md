# Desain LaporBen

Disetujui 30 Desember 2026. Tahap 1: berbasis aturan, tanpa API AI.

## Tujuan
Mahasiswa mengisi satu draf, lalu mengunduh laporan Word dan slide PowerPoint yang isinya sinkron. Pengunjung portofolio bisa mencobanya lewat contoh data tanpa mengetik.

Di luar cakupan: akun, database, kolaborasi, AI, editor rumus.

## Keputusan

| Hal | Pilihan | Alasan |
|---|---|---|
| Kontrak data | `ProjectPayload` di Pydantic, tipe TypeScript dibuat dari OpenAPI | Skema hanya ditulis sekali |
| Hosting | Frontend dan backend sebagai dua proyek Vercel | Satu platform. Opsi Render gratis ditolak karena server tidur setelah 15 menit sepi |
| Batas kiriman 4,5 MB | Gambar dikompres di browser, `.docx` dan `.pptx` diminta terpisah | Berlaku pada paket gratis tanpa opsi beta |
| Pratinjau | `/api/preview` memakai fungsi penyusun slide yang sama dengan export | Pratinjau dan file tidak bisa berbeda |
| Penyimpanan draf | IndexedDB di browser | Tanpa server, dan cukup besar untuk gambar |

## Antarmuka
- Halaman depan memakai papan hijau berpola kertas milimeter blok. Warna punggung jilid menandai kelompok template (`--color-jilid-*`).
- Format bawaan adalah Umum. Format Telkom University dipilih lewat menu Format; tandanya hanya muncul di template yang disusun dari dokumen resmi.
- `frontend/lib/features.ts` adalah satu-satunya daftar fitur: guna dan letaknya. Dipakai peta di halaman depan dan Panduan di editor. Tempatnya ditandai `data-fitur` di elemennya.
- Kalau letak alat di editor berubah, jalankan `node scripts/gambar.mjs` supaya gambar dan nomor di peta ikut berubah.

## Aturan dokumen Word
- A4. Margin 4-3-3-3 berarti kiri 4 cm, sisi lain 3 cm.
- Times New Roman 12 atau Arial 11; spasi 1,15 atau 1,5; rata kanan-kiri; baris pertama menjorok 1 cm.
- Judul bab memakai Heading 1 dua baris (`BAB I`, lalu judul), subbab memakai Heading 2 (`1.1 Latar Belakang`).
- Sampul tanpa nomor halaman, daftar isi memakai i, ii, dan isi mulai dari 1.
- Caption gambar di bawah gambar, caption tabel di atas tabel, nomor `bab.urutan`.
- Daftar isi berupa field Word. Nomornya diisi `docx_engine/pagination.py` dari gaya, lebar huruf, gambar, dan tabel di dokumen, supaya tetap terlihat di Google Docs, WPS, dan HP. Word memperbaruinya saat file dibuka.
- Nomor di kertas editor memakai perhitungan yang sama lewat `/api/pages`, terpisah dari `/api/preview` karena seluruh dokumen harus disusun dulu.

## Pedoman KP FTE Telkom University
Sumber: Buku Panduan Kerja Praktik FTE Universitas Telkom 2022, https://bpe.telkomuniversity.ac.id/wp-content/uploads/2022/03/Buku-Panduan-KP-2022.pdf
- Times New Roman 12, spasi 1,5, margin kiri 4 cm dan sisi lain 3 cm, sitasi bernomor.
- Nomor halaman di kanan atas; halaman yang memuat judul bab memakai tengah bawah.
- Empat bab: Pendahuluan, Profil Institusi, Kegiatan dan Pembahasan Kritis, Simpulan dan Saran.
- Urutan halaman awal: pengesahan, abstrak, kata pengantar, daftar isi, daftar gambar, daftar tabel. Panduan menaruh kata pengantar setelah daftar isi; urutan ini mengikuti laporan mahasiswa yang dijadikan contoh.

## Jenis laporan lain di Telkom University
| Jenis | Susunan | Sumber |
|---|---|---|
| Tugas besar | Telkom: margin 2,54 cm, judul 12 pt, daftar gambar dan tabel, sampul berisi nama mata kuliah, bab akhir Kesimpulan dan Saran | Contoh laporan tugas besar mahasiswa S1 Teknik Telekomunikasi, bukan aturan resmi |
| Makalah atau tugas | Tiga bab | Pola umum, bukan aturan resmi |
| Praktikum | Tujuan, alat dan bahan, dasar teori, pengolahan data, analisis, kesimpulan; judul bernomor `1.` tanpa ganti halaman | Tata tertib praktikum Fisika Dasar, https://www.scribd.com/document/423946361/Cover-jurnal-telkom-university |
| Capstone CD-1 sampai CD-5 | Judul bernomor `1`, margin 2,54 cm, nomor kanan atas, tabel pengesahan, timeline revisi | Template dokumen FTE-CD dan pedoman, https://see.telkomuniversity.ac.id/wp-content/uploads/2022/08/Buku-pedoman-TA-Capstone_FTE_2022.pdf |
| Buku Capstone | `BAB 1` sampai `BAB 5`, satu bab per dokumen CD | Format Buku TA Capstone di https://see.telkomuniversity.ac.id/kelengkapan-ta |
| Tugas akhir | Lima bab; pengesahan, orisinalitas, abstrak, abstract, kata pengantar, daftar | Format Buku Tugas Akhir FTE, https://see.telkomuniversity.ac.id/wp-content/uploads/2022/01/Format-Buku-Tugas-Akhir.docx |

- Ganti jenis laporan mengatur ulang halaman awal, letak nomor, dan gaya judul bab. Bab yang sudah ditulis tidak pernah dibuang; susunan kosong hanya ditawarkan lewat tombol dan bisa diurungkan.
- Isian yang tidak dipakai jenis laporan itu (misalnya anggota kelompok di tugas akhir) tetap tersimpan, tetapi tidak dicetak.
- Alamat, telepon, dan email di pernyataan orisinalitas dibiarkan titik-titik untuk ditulis tangan.

## Membantu pengisian

- File Word dibuka di browser: `word.ts` mengubah isinya menjadi baris teks bertanda, `import.ts` membaginya ke bab, dan `word-draft.ts` mengisi identitas serta format. Teks tempelan memakai `import.ts` yang sama.
- Daftar pustaka dari file disimpan utuh (jenis `manual`) dan dicetak apa adanya, supaya tidak ada yang berubah karena salah tebak. Sitasi [1] dan sebutan "Tabel 2.1" diganti rujukan, jadi nomornya ikut berubah.
- Gambar dikecilkan bertahap sampai laporannya muat di batas kiriman Vercel. Kiriman besar dikompresi gzip.
- Bab yang panjang tampil sebagai daftar subbab yang bisa dibuka satu per satu.
- Teks yang ditempel dibaca dengan aturan tetap, tanpa AI. Hasil bacaannya ditampilkan dulu, bisa diurungkan, dan bab yang tidak disebut tidak disentuh.
- Panduan subbab hanya muncul selama subbabnya kosong. Contohnya berupa placeholder, jadi tidak pernah ikut tercetak.
- Identitas disimpan hanya saat pengguna mengetik sendiri. Contoh data tidak ikut tersimpan.
- Rumus diurai menjadi satu pohon di server. Word (OMML) dan pratinjau (MathML) memakai pohon yang sama. Rumus yang belum selesai diketik tetap ditampilkan, tidak menjadi kesalahan.

## Aturan slide
- Tujuh desain. Desain hanya mengubah tampilan, tidak pernah mengubah kata.
- 16:9. Urutan: judul, isi presentasi (kalau ada tiga bab atau lebih), latar belakang, rumusan dan tujuan, metodologi, hasil dan pembahasan, kesimpulan dan saran, terima kasih.
- Slide punya halaman sendiri (`/editor/slide`) dan memakai draf yang sama lewat `components/workspace.tsx`. Halaman laporan mengirim `slides.enabled = false`, sehingga server tidak menyusun slide yang tidak dilihat.
- Bab II tidak masuk slide kecuali dinyalakan.
- Paling banyak 5 poin per slide. Kalimat dipilih dan dipendekkan, tidak ditulis ulang. Pengguna boleh mengganti poin.
- Pemendekan tidak boleh membuang syarat atau pengecualian ("jika", "kecuali", "tetapi").
- Logo ada di setiap slide kecuali penutup. Poin yang sedikit direnggangkan atau dijadikan kartu, dan tabel dengan sedikit penjelasan memakai lebar penuh, supaya slide tidak kosong.
- Subbab dengan tepat dua sub-subbab pendek menjadi satu slide dua kolom.
- Speaker notes berisi teks lengkap.

## Penanda di dalam teks
`[@kunci]` untuk sitasi, `[#id]` untuk rujukan gambar atau tabel, `*teks*` untuk miring.

## Tampilan
Kertas putih di meja abu kehijauan, dengan satu warna hijau untuk tombol dan tempat kursor. Merah hanya untuk yang wajib dan yang menghapus. Halaman depan langsung menjadi tempat mulai: buka file, tempel teks, atau pilih template.

Editor laporan: empat langkah (identitas, isi, gambar, format dan unduh) dan daftar isi di kiri, kertas yang bisa diketik di tengah, panel langkah yang dipilih di kanan. Status tiap langkah dihitung `stepsOf` di `lib/steps.ts`. Halaman depan punya kotak coba ketik; isinya terbawa ke draf baru lewat `leavePoints`. Warna dan huruf diatur sebagai token di `app/globals.css`, dengan satu aksen hijau. Setiap teks di kertas punya alamat, dibaca dan ditulis lewat `readText` dan `writeText` di `lib/paper.ts`. Di HP, huruf di kertas dibesarkan dan panelnya dibuka dari tombol bawah.
