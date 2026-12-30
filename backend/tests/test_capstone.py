"""Format FTE Telkom University: dokumen Capstone Design, buku Capstone, dan buku TA."""

import io

import pytest
from docx import Document
from docx.oxml.ns import qn

from app.docx_engine import render_docx
from app.schema import ProjectPayload
from tests.factory import image_url, raw_payload, section

MEMBERS = [
    {"name": "Dina Ayu", "student_id": "222"},
    {"name": "Fajar Nugraha", "student_id": "333"},
]


def make(doc_type="capstone", front=None, layout=None, chapters=None, **identity):
    data = raw_payload()
    data["identity"].update(
        doc_type=doc_type, university="Universitas Telkom", city="Bandung", members=MEMBERS
    )
    data["identity"].update(identity)
    data["format"].update(guideline="telkom", **(layout or {}))
    data["front_matter"] = front or {}
    if chapters:
        data["chapters"] = chapters
    return ProjectPayload.model_validate(data)


def opened(payload):
    return Document(io.BytesIO(render_docx(payload)))


def texts(document):
    return [p.text for p in document.paragraphs]


CD = {"margin": "2.54", "page_number": "kanan_atas", "chapter_style": "angka"}


def test_capstone_cover_order():
    document = opened(make(layout=CD, logo=image_url(size=(600, 200))))
    lines = [t for t in texts(document) if t][:9]
    assert lines == [
        "DOKUMEN CD-1",
        "PENGUKURAN SINYAL WIFI",
        "Oleh :",
        "Raka Pratama / 1234567890",
        "Dina Ayu / 222",
        "Fajar Nugraha / 333",
        "PRODI TEKNIK TELEKOMUNIKASI",
        "FAKULTAS TEKNIK ELEKTRO",
        "UNIVERSITAS TELKOM",
    ]
    names = next(p for p in document.paragraphs if p.text.startswith("Dina"))
    assert names.runs[0].bold


@pytest.mark.parametrize("doc_type", ["capstone", "tugas_besar", "ta"])
def test_wide_logo_is_large_on_the_cover(doc_type):
    document = opened(make(doc_type, logo=image_url(size=(600, 200))))
    assert document.inline_shapes[0].width.cm >= 8


def test_capstone_approval_and_revision_tables():
    revisions = [
        {"version": "01", "date": "15/11/2026", "note": "Draf", "fix": "Awal", "pages": "3"}
    ]
    front = {"approval": True, "contents": False, "revisions": revisions}
    document = opened(make(front=front, layout=CD, capstone_doc="CD-2", approved_on="19/11/2026"))
    assert "Lembar Pengesahan Dokumen" in texts(document)
    assert "Timeline Revisi Dokumen" in texts(document)
    details, approval, timeline = document.tables[:3]
    values = {row.cells[0].text: row.cells[2].text for row in details.rows}
    assert values["Nomor Dokumen"] == "FTE-CD-2"
    assert values["Nomor Revisi"] == "01"
    assert values["Tanggal Pengesahan"] == "19/11/2026"
    everyone = " ".join(cell.text for row in approval.rows for cell in row.cells)
    for name in ("Raka Pratama", "Dina Ayu", "Fajar Nugraha", "Pembimbing 1", "Pembimbing 2"):
        assert name in everyone
    assert [c.text for c in timeline.rows[1].cells] == ["01, 15/11/2026", "Draf", "Awal", "3"]
    assert len(timeline.rows) >= 4
    assert "DAFTAR ISI" not in texts(document)


def test_numbered_headings_have_no_dot():
    document = opened(make(layout=CD))
    headings = [p.text for p in document.paragraphs if p.style.name == "Heading 1"]
    assert headings[0] == "1\tPendahuluan"


def test_capstone_margins_are_equal():
    part = opened(make(layout=CD)).sections[-1]
    sides = (part.left_margin, part.top_margin, part.right_margin, part.bottom_margin)
    assert {round(side.cm, 2) for side in sides} == {2.54}


def test_capstone_book_uses_arabic_chapter_numbers():
    document = opened(make(capstone_doc="buku", layout={"chapter_style": "bab_angka"}))
    assert texts(document)[0] == "BUKU TUGAS AKHIR"
    heading = next(p for p in document.paragraphs if p.style.name == "Heading 1")
    assert heading.text.startswith("BAB 1\n")
    assert any(p.text.startswith("BAB 1 PENDAHULUAN") for p in document.paragraphs)


def deep_chapters():
    parts = [section("a", "Analisis"), section("b", "Aspek Ekonomi"), section("c", "Aspek Lain")]
    parts[1]["level"] = parts[2]["level"] = 3
    parts.append(section("d", "Kebutuhan"))
    return [{"id": "c1", "role": "intro", "title": "Masalah", "sections": parts}]


def test_third_level_headings_are_numbered_under_their_parent():
    document = opened(make(chapters=deep_chapters()))
    deep = [p.text for p in document.paragraphs if p.style.name == "Heading 3"]
    assert deep == ["1.1.1\tAspek Ekonomi", "1.1.2\tAspek Lain"]
    assert "1.2\tKebutuhan" in texts(document)
    assert any(p.style.name == "toc 3" for p in document.paragraphs)


def test_third_level_without_parent_becomes_second_level():
    parts = [section("a", "Sendiri") | {"level": 3}]
    chapters = [{"id": "c1", "title": "Masalah", "sections": parts}]
    assert "1.1\tSendiri" in texts(opened(make(chapters=chapters)))


def test_keywords_and_thanks():
    front = {
        "abstract": "Ringkasan.",
        "keywords": "BTS, IoT",
        "abstract_en": "Summary.",
        "keywords_en": "BTS, IoT",
        "thanks": "Terima kasih.",
    }
    found = texts(opened(make("ta", front=front)))
    assert "Kata Kunci: BTS, IoT" in found
    assert "Keywords: BTS, IoT" in found
    assert found.index("UCAPAN TERIMA KASIH") < found.index("DAFTAR ISI")


def test_thesis_cover_and_approval_follow_the_faculty_book():
    document = opened(make("ta", front={"approval": True}, title_en="WiFi Signal"))
    found = [t for t in texts(document) if t]
    assert found[:5] == [
        "PENGUKURAN SINYAL WIFI",
        "(WIFI SIGNAL)",
        "TUGAS AKHIR",
        "Disusun sebagai syarat mata kuliah Tugas Akhir",
        "Program Studi Teknik Telekomunikasi",
    ]
    assert "Telah disetujui dan disahkan sebagai Buku Tugas Akhir" in found


@pytest.mark.parametrize("number", ["bawah", "kanan_atas"])
@pytest.mark.parametrize("style", ["bab", "angka"])
def test_footer_picture_is_on_every_page_after_the_cover(number, style):
    layout = {"page_number": number, "chapter_style": style}
    document = opened(make(layout=layout, footer_image=image_url(size=(1000, 136))))
    cover, *rest = document.sections
    assert not cover.footer._element.findall(".//" + qn("wp:anchor"))
    first = rest[0]
    footers = [first.footer]
    if first.different_first_page_header_footer:
        footers.append(first.first_page_footer)
    for footer in footers:
        assert len(footer._element.findall(".//" + qn("wp:anchor"))) == 1
    height = 21 * 136 / 1000
    assert all(part.bottom_margin.cm > height for part in rest)


def test_telkom_captions_are_fully_bold():
    document = opened(make("tugas_besar"))
    caption = next(p for p in document.paragraphs if p.style.name == "Caption")
    assert all(run.bold for run in caption.runs if run.text.strip())
