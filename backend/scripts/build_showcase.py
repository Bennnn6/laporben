"""Buat file dan gambar contoh di halaman depan dari mesin yang sama dengan unduhan.

Butuh LibreOffice (soffice) dan Poppler (pdftoppm). Jalankan lagi kalau tampilan hasilnya berubah:
python scripts/build_showcase.py
"""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.docx_engine import render_docx  # noqa: E402
from app.pptx_engine import render_pptx  # noqa: E402
from app.schema import ProjectPayload  # noqa: E402

PUBLIC = ROOT / "frontend" / "public"
TARGET = PUBLIC / "contoh"
# Nama gambar, dan judul yang harus ada di halamannya.
PAGES = {
    "laporan": {"sampul": "Disusun oleh", "hasil": "Hasil Pengukuran\n"},
    "slide": {"slide-judul": "Kelompok 1", "slide-hasil": "Analisis Kuat Sinyal"},
}
WIDTH = {"laporan": 900, "slide": 1200}


def find_page(pdf: Path, text: str, skip_contents: bool) -> int:
    pages = subprocess.check_output(["pdftotext", "-layout", pdf, "-"], text=True).split("\f")
    for number, page in enumerate(pages, 1):
        if text in page and not (skip_contents and "DAFTAR" in page):
            return number
    raise SystemExit(f"“{text}” tidak ada di {pdf.name}")


def main() -> None:
    sample = json.loads((PUBLIC / "contoh-tubes.json").read_text(encoding="utf-8"))
    payload = ProjectPayload.model_validate(sample)
    TARGET.mkdir(exist_ok=True)
    files = {
        "laporan": (TARGET / "laporan-contoh.docx", render_docx(payload)),
        "slide": (TARGET / "slide-contoh.pptx", render_pptx(payload)),
    }
    with tempfile.TemporaryDirectory() as folder:
        for kind, (path, content) in files.items():
            path.write_bytes(content)
            subprocess.run(
                ["soffice", "--headless", "--convert-to", "pdf", "--outdir", folder, path],
                check=True,
                capture_output=True,
            )
            pdf = Path(folder, path.stem + ".pdf")
            for name, text in PAGES[kind].items():
                page = str(find_page(pdf, text, skip_contents=kind == "laporan"))
                shot = Path(folder, name)
                command = ["pdftoppm", "-r", "200", "-f", page, "-singlefile", "-png", pdf, shot]
                subprocess.run(command, check=True)
                with Image.open(shot.with_suffix(".png")) as image:
                    height = round(image.height * WIDTH[kind] / image.width)
                    small = image.convert("RGB").resize((WIDTH[kind], height), Image.LANCZOS)
                small.save(TARGET / f"{name}.webp", quality=84, method=6)
                print(name, page, small.size)


if __name__ == "__main__":
    main()
