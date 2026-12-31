"""Nomor halaman yang sudah terisi di file, dan yang dipakai kertas di editor."""

import io

import pytest
from docx import Document
from docx.oxml.ns import qn
from fastapi.testclient import TestClient

from app.docx_engine import preview_pages, render_docx
from app.main import app
from app.schema import ProjectPayload
from tests.factory import image_url, paragraph, raw_payload, section

LONG = "Kalimat contoh yang cukup panjang untuk mengisi satu baris laporan ini. " * 12
FRONT = {"preface": "Terima kasih.", "list_of_figures": True, "list_of_tables": True}


def make(chapters=None, front=None, **layout) -> ProjectPayload:
    data = raw_payload()
    data["front_matter"] = front or {}
    data["format"].update(layout)
    if chapters is not None:
        data["chapters"] = chapters
    return ProjectPayload.model_validate(data)


def chapter(id_: str, *sections: dict, **more) -> dict:
    return {"id": id_, "title": f"Judul {id_}", "sections": list(sections), **more}


def listed(payload: ProjectPayload) -> dict[str, str]:
    """Judul dan nomor di daftar isi, daftar gambar, dan daftar tabel."""
    document = Document(io.BytesIO(render_docx(payload)))
    rows = [p.text for p in document.paragraphs if p.style.name.startswith(("toc", "table of"))]
    return dict(row.rsplit("\t", 1) for row in rows)


@pytest.mark.parametrize("number", ["bawah", "kanan_atas"])
@pytest.mark.parametrize("style", ["bab", "bab_angka", "angka"])
@pytest.mark.parametrize("font", ["times", "arial"])
def test_every_listed_title_has_a_page_number(number, style, font):
    rows = listed(make(front=FRONT, page_number=number, chapter_style=style, font=font))
    assert rows
    assert all(rows.values()), rows
    assert rows["KATA PENGANTAR"] == "i"


def test_numbers_follow_the_pages():
    pages = [paragraph(f"p{n}", LONG) for n in range(12)]
    payload = make(
        [
            chapter("satu", section("a", "Awal", *pages), section("b", "Akhir")),
            chapter("dua", section("c", "Lanjut", paragraph("q", "Isi."))),
        ],
        front={"preface": "Terima kasih."},
    )
    numbering = preview_pages(payload)
    assert numbering.starts["satu"] == numbering.starts["a"] == "1"
    last = int(numbering.starts["b"])
    assert last > 1
    assert numbering.starts["dua"] == str(last + 1)
    assert numbering.sheets["satu"] == f"1-{last}"
    assert numbering.sheets["dua"] == str(last + 1)
    assert numbering.sheets["preface"] == "i"
    assert numbering.sheets["isi"] == "ii"


def test_heading_moves_with_its_first_lines():
    def start(filler: int) -> tuple[int, int]:
        lines = [paragraph(f"p{n}", "Satu baris.") for n in range(filler)]
        found = preview_pages(
            make(
                [
                    chapter(
                        "x", section("a", "Awal", *lines), section("b", "B", paragraph("q", "Isi."))
                    )
                ]
            )
        )
        return int(found.starts["b"]), filler

    moved = next(n for n in range(10, 60) if start(n)[0] == 2)
    # Satu baris lebih sedikit masih muat, dan tidak pernah kembali ke halaman 1.
    assert start(moved - 1)[0] == 1
    assert all(start(n)[0] == 2 for n in range(moved, moved + 5))


def test_running_chapters_share_one_sheet():
    numbering = preview_pages(make(chapter_style="angka"))
    assert numbering.sheets["naskah"].startswith("1")


def test_pictures_take_room():
    def last_page(image):
        figures = [
            {"type": "figure", "id": f"g{n}", "caption": "Foto", "image": image} for n in range(4)
        ]
        return int(preview_pages(make([chapter("x", section("a", "A", *figures))])).starts["g3"])

    tall = image_url(size=(900, 900))
    assert last_page(tall) > last_page(None)
    # Pratinjau hanya mengirim awal file gambar.
    assert last_page(tall[:4000]) == last_page(tall)
    assert last_page("ada") >= 1


def test_page_count_is_filled_on_the_capstone_sheet():
    data = raw_payload()
    data["identity"].update(doc_type="capstone", capstone_doc="CD-1")
    data["front_matter"] = {"approval": True}
    document = Document(io.BytesIO(render_docx(ProjectPayload.model_validate(data))))
    cell = next(
        row.cells[2].text
        for table in document.tables
        for row in table.rows
        if row.cells[0].text == "Jumlah Halaman"
    )
    assert int(cell) >= 4
    toc = [p.text.split("\t")[0] for p in document.paragraphs if p.style.name == "toc 1"]
    assert toc[:2] == ["Lembar Pengesahan Dokumen", "Timeline Revisi Dokumen"]


def test_bookmarks_are_unique_and_every_reference_exists():
    document = Document(io.BytesIO(render_docx(make(front=FRONT))))
    marks = list(document.element.iter(qn("w:bookmarkStart")))
    ids, names = ([m.get(qn(f"w:{key}")) for m in marks] for key in ("id", "name"))
    assert len(set(ids)) == len(ids) and len(set(names)) == len(names)
    codes = [c.text.split() for c in document.element.iter(qn("w:instrText"))]
    assert {code[1] for code in codes if code[0] == "PAGEREF"} <= set(names)


def test_pages_route_accepts_an_unfinished_draft():
    data = raw_payload()
    data["identity"].update(title="", author="")
    data["chapters"][0]["title"] = ""
    response = TestClient(app).post("/api/pages", json=data)
    assert response.status_code == 200
    assert response.json()["sheets"]
    data["chapters"], data["front_matter"] = [], {"contents": False}
    assert TestClient(app).post("/api/pages", json=data).status_code in (200, 422)
