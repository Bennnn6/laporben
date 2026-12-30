# Rencana kerja LaporBen

Setiap bagian dimulai dari tes yang gagal. Selesai kalau `pytest`, `ruff check`, `npm run lint`, `npm run build`, dan `npm run test:e2e` lolos.

1. **Skema** `backend/app/schema.py`: `ProjectPayload` dan validasi berbahasa Indonesia.
2. **Inti** `backend/app/core/`
   - `numbering.py`: `roman(n)`, `number_assets(payload) -> dict[id, AssetLabel]`
   - `citations.py`: `Bibliography(references, style, texts)` dengan `.cite(key)` dan `.entries`
   - `inline.py`: `parse_inline(text, labels, bibliography) -> list[Run]`
   - `points.py`: `split_sentences`, `shorten`, `pick_points`
   - `images.py`: `load_image(data_url) -> PreparedImage`
   - `slides.py`: `build_slides(payload) -> list[Slide]`
3. **Word** `backend/app/docx_engine/`: `render_docx(payload) -> bytes`
4. **PowerPoint** `backend/app/pptx_engine/`: `render_pptx(payload) -> bytes`
5. **API** `backend/app/main.py`: `/api/health`, `/api/preview`, `/api/export/docx`, `/api/export/pptx`
6. **Frontend**: halaman depan, `/editor`, pratinjau, contoh data, export
7. **Verifikasi**: hasil export dirender jadi gambar dan dilihat, tampilan dicek di desktop dan HP

## Masukan yang rawan
- Teks tanpa titik, atau satu kalimat sangat panjang
- Singkatan bertitik ("dkk.", "dB.", "2.4 GHz") yang salah dianggap akhir kalimat
- Gambar rusak, transparan, berputar karena EXIF, atau sangat tinggi
- Sitasi atau rujukan ke item yang sudah dihapus
- Tabel dengan jumlah kolom tidak sama antarbaris
- Bagian yang dibiarkan kosong
