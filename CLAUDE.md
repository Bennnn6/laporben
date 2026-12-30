# LaporBen

Monorepo: `backend/` (FastAPI, python-docx, python-pptx) dan `frontend/` (Next.js, Tailwind). Desain ada di `docs/desain.md`.

## Aturan
- `backend/app/schema.py` adalah satu-satunya definisi data. Setelah mengubahnya, jalankan `python scripts/export_openapi.py` lalu `npm run types`.
- Alur dan poin slide hanya disusun di `core/slides.py`. Jangan menyusunnya ulang di frontend.
- Aturan pemisah kalimat ada di dua bahasa (`core/points.py`, `frontend/lib/text.ts`). Tambahkan kasus baru ke `frontend/lib/sentences.cases.json`; kedua tes membacanya.
- `points.shorten` tidak boleh membuang syarat atau pengecualian.
- Sisipkan elemen OOXML sesuai urutan skema (`oxml.insert_before`), karena Word menolak urutan yang salah.
- Teks antarmuka berbahasa Indonesia, singkat, tanpa tanda pisah panjang.

## Perintah
- Backend: `python -m pytest`, `ruff check .`
- Frontend: `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`
