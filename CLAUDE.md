# LaporBen

Monorepo: `backend/` (FastAPI, python-docx, python-pptx) dan `frontend/` (Next.js, Tailwind). Desain ada di `docs/desain.md`.

## Aturan
- `backend/app/schema.py` adalah satu-satunya definisi data. Setelah mengubahnya, jalankan `python scripts/export_openapi.py` lalu `npm run types`.
- Alur dan poin slide hanya disusun di `core/slides.py`. Jangan menyusunnya ulang di frontend.
- Tampilan slide didefinisikan di `core/themes.py` dan dihitung di `core/layout.py`. Frontend hanya menggambar hasilnya; jangan menghitung ukuran di sana.
- Susunan bab per jenis laporan ada di `frontend/lib/templates.ts`. Isi sampul hanya disusun di `docx_engine/cover.py`; pratinjau menerimanya lewat `/api/preview`.
- Isian yang tidak berlaku untuk suatu jenis laporan tidak boleh ikut tercetak.
- Nomor bab dan subbab dihitung di `core/numbering.py` dan `frontend/lib/headings.ts`. Ubah keduanya bersama.
- Logo dan gambar kaki kampus tidak disimpan di repositori. Pengguna mengunggahnya sendiri.
- Warna slide memakai peran (`accent`, `surface`, dan lain-lain), bukan kode warna langsung.
- Aturan pemisah kalimat ada di dua bahasa (`core/points.py`, `frontend/lib/text.ts`). Tambahkan kasus baru ke `frontend/lib/sentences.cases.json`; kedua tes membacanya.
- `points.shorten` tidak boleh membuang syarat atau pengecualian.
- Sisipkan elemen OOXML sesuai urutan skema (`oxml.insert_before`), karena Word menolak urutan yang salah.
- Teks antarmuka berbahasa Indonesia, singkat, tanpa tanda pisah panjang.

## Perintah
- Backend: `python -m pytest`, `ruff check .`
- Frontend: `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`
