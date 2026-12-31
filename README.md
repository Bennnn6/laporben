# LaporBen

[![Tes](https://github.com/Bennnn6/laporben/actions/workflows/tes.yml/badge.svg)](https://github.com/Bennnn6/laporben/actions/workflows/tes.yml)

Dari draf jadi laporan akademik & slide presentasi siap kirim.

**[Coba di laporben.vercel.app](https://laporben.vercel.app)**, gratis dan tanpa akun. Mau langsung melihat hasil? Buka [contoh tugas besar di editor](https://laporben.vercel.app/editor?contoh=tubes).

![Editor laporan dengan daftar bab di kiri, kertas berisi rumus dan sitasi di tengah, dan daftar yang masih kurang di kanan](docs/gambar/editor.png)

Mahasiswa mengisi satu draf terstruktur. LaporBen membuat laporan Word (`.docx`) dan slide PowerPoint (`.pptx`) dari data yang sama, sesuai format laporan yang umum dipakai kampus di Indonesia.

## Hasilnya
<table>
  <tr>
    <td rowspan="2"><img src="frontend/public/contoh/hasil.webp" alt="Halaman Bab IV dengan tabel dan grafik bernomor" width="360"></td>
    <td><img src="frontend/public/contoh/slide-judul.webp" alt="Slide judul desain Kampus" width="430"></td>
  </tr>
  <tr>
    <td><img src="frontend/public/contoh/slide-hasil.webp" alt="Slide analisis dengan grafik dan tiga poin" width="430"></td>
  </tr>
</table>

Unduh contohnya: [laporan Word](https://laporben.vercel.app/contoh/laporan-contoh.docx) dan [slide PowerPoint](https://laporben.vercel.app/contoh/slide-contoh.pptx).

Gambar di atas diambil dari file hasil unduhan. Nama dan angkanya hanya ilustrasi.

<details>
<summary>Halaman slide dan tampilan di HP</summary>

![Halaman slide dengan pilihan desain di kiri dan pratinjau di kanan](docs/gambar/slide.png)

<img src="docs/gambar/hp.png" alt="Editor laporan di layar HP" width="300">

</details>

## Cara kerjanya
- **Satu sumber data.** Skema Pydantic di server menghasilkan OpenAPI, lalu tipe TypeScript. Word, PowerPoint, dan pratinjau memakai data yang sama.
- **Pratinjau sama dengan hasil.** Pratinjau slide dan file PowerPoint memakai fungsi penyusun yang sama.
- **Tanpa AI dan tanpa database.** Semua aturan tetap, draf tersimpan di browser, dan isinya dikirim ke server hanya untuk pratinjau dan file.
- **Diuji menyeluruh.** Ada tes unit di web dan server, serta tes Playwright di layar laptop dan HP. Semuanya berjalan otomatis di GitHub Actions.

Dibuat dengan Next.js, TypeScript, Tailwind CSS, FastAPI, python-docx, dan python-pptx.

## Fitur
- Menulis langsung di kertas, seperti di Word. Klik bagian mana pun, termasuk sampul, lalu ketik. Alatnya: gaya teks, miring, sitasi, rujukan, subbab, gambar, tabel, rumus, urungkan, dan ulangi.
- Lebih dari 70 template: tugas kuliah, proposal, magang dan kegiatan, tugas akhir, Capstone, pendidikan dan kesehatan, serta laporan teknis. Tiap subbab punya petunjuk isi (`frontend/lib/gallery.ts`, `frontend/lib/guide.ts`). Template yang disusun dari dokumen resmi FTE diberi tanda; sisanya ditulis sebagai format umum.
- Hampir 30 tabel siap pakai, misalnya anggaran, jadwal, SWOT, dan matriks keputusan. Total, galat, rata-rata, dan peringkat dihitung sendiri (`frontend/lib/ready-tables.ts`, `frontend/lib/table.ts`).
- Grafik dan diagram dari teks biasa: batang, garis, lingkaran, diagram alir, diagram blok, struktur organisasi, Gantt, sebab akibat, dan use case. Klik gambarnya untuk mengubah isinya (`frontend/lib/drawing.ts`).
- Lampiran bernomor huruf setelah daftar pustaka.
- Kata tidak baku seperti "analisa" dan "resiko" ditunjukkan dan bisa diganti sekali klik (`frontend/lib/tidy.ts`).
- Daftar "Yang kurang" menunjukkan bagian yang belum diisi dan membawa kursor ke sana.
- Pustaka dicari lewat judul atau DOI dengan data Crossref, lalu langsung tersitasi (`frontend/lib/crossref.ts`).
- Semua laporan tersimpan di browser dan bisa dibuka lagi dari halaman depan. Draf bisa disimpan sebagai file `.laporben` untuk teman sekelompok atau perangkat lain.
- Margin 4-3-3-3, 3-3-3-3, atau 2,54 cm, Times New Roman 12 atau Arial 11, spasi 1,15 atau 1,5.
- Sampul, daftar isi, nomor halaman, nomor gambar dan tabel, serta daftar pustaka IEEE atau APA.
- Format umum jadi bawaan. Jenis laporan utama juga punya susunan khusus Telkom University.
- Panduan di editor menjelaskan guna tiap fitur dan menunjukkan letaknya di layar.
- Laporan kelompok sampai 10 orang. Semua nama dan NIM masuk ke sampul, lembar pengesahan, dan slide judul.
- Capstone Design FTE: dokumen CD-1 sampai CD-5 dengan tabel pengesahan dan timeline revisi, serta buku Capstone.
- Tugas akhir: dua pembimbing, lembar pengesahan, pernyataan orisinalitas, abstrak, abstract, kata kunci, dan ucapan terima kasih.
- Sub-subbab bernomor (3.2.1) dan gambar kaki halaman kampus.
- Buka laporan Word (.docx) yang sudah ada, edit di web, lalu unduh lagi. Bab, tabel, gambar, rumus, huruf miring, sitasi, dan daftar pustakanya ikut. File dibaca di browser (`frontend/lib/word.ts`).
- Tempel seluruh teks dari Word atau catatan sekaligus. Bab, subbab, daftar, dan tabelnya dibagi otomatis (`frontend/lib/import.ts`).
- Rumus diketik seperti `P_n = P_0 * (1 + r)^n`, lalu menjadi rumus Word yang bisa diedit dan bernomor otomatis (`backend/app/core/formula.py`).
- Tabel dan gambar punya baris "Sumber:".
- Subbab yang kosong menampilkan pertanyaan panduan dan contoh kalimat. Nama, prodi, dan logo diingat di browser untuk laporan berikutnya.
- Slide terpisah dari laporan. Tekan Buat slide hanya kalau perlu presentasi; isinya diambil dari laporan yang sama.
- Tujuh desain slide (Kampus, Akademik, Panel, Jurnal, Malam, Kartu, Poster) dengan warna utama yang bisa diganti. Teks selalu dijaga tetap terbaca.
- Slide 16:9, paling banyak lima poin per slide, teks lengkap di catatan pembicara. Poin bisa ditulis ulang sendiri.
- Contoh laporan jadi di halaman depan: gambar halamannya, file yang bisa diunduh, dan versi yang bisa dibuka di editor.
- Laporan yang dibuka di dua tab tetap sama. Ketikan yang bertabrakan disimpan sebagai laporan terpisah.

## Menjalankan di Windows
Butuh Python 3.11+ dan Node.js 22+.

1. Klik dua kali `pasang.bat` (sekali saja). Cache disimpan di `.cache` dalam folder ini, bukan di drive C, dan boleh dihapus setelah selesai.
2. Klik dua kali `mulai.bat`. Browser membuka http://localhost:3000.

Klik dua kali `unggah.bat` untuk menyimpan perubahan dan mengirimnya ke GitHub.

## Menjalankan di macOS atau Linux
```bash
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m uvicorn app.main:app --port 8000 --reload

# terminal kedua
cd frontend
npm ci && npm run dev
```

## Struktur
```
backend/app/
  schema.py        ProjectPayload, satu sumber data
  core/            penomoran, sitasi, pemilih poin, gambar, alur slide
    themes.py      definisi desain slide
    tables.py      ukuran tabel di slide
    layout.py      posisi dan ukuran huruf setiap slide
  docx_engine/     generator Word
  pptx_engine/     generator PowerPoint
  main.py          API
frontend/
  app/             halaman depan dan /editor
  components/
    start/         halaman depan dan galeri template
    paper/         kertas yang bisa diketik dan alatnya
    panel/         yang kurang, format, pustaka, data
  lib/             logika draf, API, tipe hasil generate
docs/              desain dan rencana kerja
```

Alur data: kertas → `ProjectPayload` → `/api/preview`, `/api/export/docx`, `/api/export/pptx`. Pratinjau slide dan file PowerPoint memakai fungsi penyusun yang sama (`core/slides.py`).

## Menambah template
Template baru cukup ditambahkan ke daftar di `frontend/lib/gallery.ts` atau `gallery-extra.ts`: nama, kelompok, nama di sampul, dan susunan babnya. Tes memastikan tiap subbab punya petunjuk isi.

## Menambah jenis laporan
Susunan bab dan format bawaannya ada di `frontend/lib/templates.ts`. Urutan sampul ada di `backend/app/docx_engine/cover.py`, halaman awal di `front.py`. Pratinjau sampul memakai hasil dari server.

## Menambah desain slide
Tambahkan satu `Theme` di `core/themes.py` dan namanya di `SlideDesign` (`schema.py`), lalu buat ulang tipe TypeScript. Pratinjau, pilihan desain, dan file PowerPoint ikut otomatis. Tes di `test_themes.py` memeriksa kontras dan memastikan isinya muat.

## Mengubah skema
Setelah mengubah `schema.py`, buat ulang tipe TypeScript:
```bash
cd backend && python scripts/export_openapi.py
cd ../frontend && npm run types
```
Tes `test_committed_openapi_is_current` gagal kalau langkah ini terlewat.

## Tes
```bash
cd backend && python -m pytest && ruff check .
cd frontend && npm run lint && npm test
cd frontend && npx playwright install chromium && npm run test:e2e
```
Semua tes ini juga berjalan di GitHub Actions setiap kali kode diunggah (`.github/workflows/tes.yml`). Hasilnya tidak menahan deploy Vercel, jadi cek tanda di halaman repositori setelah mengunggah.

## Memperbarui gambar contoh
Gambar di halaman depan, README, dan pratinjau tautan dibuat dari hasil yang sebenarnya. Kalau tampilannya berubah, buat ulang:
```bash
cd backend && python scripts/build_showcase.py   # butuh LibreOffice dan Poppler
cd ../frontend && node scripts/gambar.mjs        # butuh web dan API lokal yang sedang jalan
```

## Deploy ke Vercel
Buat dua proyek dari repositori yang sama.

| Proyek | Root Directory | Environment variable |
|---|---|---|
| API | `backend` | `ALLOWED_ORIGINS` = alamat web, misalnya `https://laporben.vercel.app` |
| Web | `frontend` | `NEXT_PUBLIC_API_URL` = alamat API, tanpa garis miring di akhir |

Deploy API dulu, isi alamatnya di proyek web, lalu isi alamat web di `ALLOWED_ORIGINS` dan deploy ulang API.

## Batasan
- Nomor halaman daftar isi sudah terisi dari perhitungan server, dan bisa meleset satu halaman. Pilih Yes saat Word menawarkan pembaruan field, atau klik daftar isi lalu tekan F9, supaya pas.
- Poin slide dipilih dan dipendekkan dari kalimat asli, tidak ditulis ulang.
- Satu laporan paling banyak 3.000 blok (paragraf, daftar, gambar, tabel, dan rumus). Total kiriman dibatasi 4,3 MB. Gambar sudah dikecilkan di browser sebelum dikirim.
- Format KP mengikuti Buku Panduan Kerja Praktik FTE 2022, Capstone mengikuti template dokumen CD, dan TA mengikuti Format Buku Tugas Akhir FTE. Fakultas lain bisa berbeda. Tugas besar dan makalah mengikuti kebiasaan umum, bukan aturan resmi.
- Tanda "(lanjutan)" pada tabel yang terpotong halaman belum otomatis. Logo kampus diunggah sendiri.
- Saat membuka file Word, lampiran, catatan kaki, dan diagram dari Shapes belum ikut. Judul tingkat empat menjadi paragraf biasa.
- Rumus diketik sebagai teks, belum ada editor visualnya. Halaman persembahan belum tersedia.
