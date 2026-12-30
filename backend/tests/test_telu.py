"""Aturan dari Buku Panduan Kerja Praktik FTE Universitas Telkom 2022."""

import io

from docx import Document
from docx.oxml.ns import qn

from app.docx_engine import render_docx
from app.schema import ProjectPayload
from tests.factory import raw_payload


def kp(**front):
    data = raw_payload()
    data["identity"].update(
        doc_type="magang",
        course="PT Contoh Telekomunikasi",
        period="23 Mei - 1 Juli 2026",
        supervisor_id="12345678",
        field_supervisor="Budi Santoso",
        field_supervisor_id="87654321",
    )
    data["format"]["guideline"] = "telu_fte"
    data["front_matter"] = {
        "approval": True,
        "abstract": "Ringkasan kegiatan.",
        "preface": "Puji syukur.\nTerima kasih.",
        "list_of_figures": True,
        "list_of_tables": True,
        **front,
    }
    return ProjectPayload.model_validate(data)


def open_kp(**front):
    return Document(io.BytesIO(render_docx(kp(**front))))


def front_titles(document):
    return [p.text for p in document.paragraphs if p.style.name in ("Judul Awal", "Judul Daftar")]


def test_front_matter_order():
    assert front_titles(open_kp()) == [
        "LEMBAR PENGESAHAN",
        "ABSTRAK",
        "KATA PENGANTAR",
        "DAFTAR ISI",
        "DAFTAR GAMBAR",
        "DAFTAR TABEL",
    ]


def test_empty_front_pages_are_left_out():
    document = open_kp(approval=False, abstract="", preface=" ", list_of_figures=False)
    assert front_titles(document) == ["DAFTAR ISI", "DAFTAR TABEL"]


def test_page_number_is_top_right_and_bottom_center_on_opening_pages():
    document = open_kp()
    for part in document.sections[1:]:
        assert part.different_first_page_header_footer
        assert "PAGE" in part.header._element.xml
        assert 'w:val="right"' in part.header._element.xml
        assert "PAGE" in part.first_page_footer._element.xml
        assert "PAGE" not in part.footer._element.xml
    assert "PAGE" not in document.sections[0].first_page_footer._element.xml


def test_each_chapter_opens_its_own_section_and_numbering_continues():
    numbers = [s._sectPr.find(qn("w:pgNumType")) for s in open_kp().sections[1:]]
    decimal = [n for n in numbers if n.get(qn("w:fmt")) == "decimal"]
    assert len(decimal) == 5  # empat bab dan daftar pustaka
    assert [n.get(qn("w:start")) for n in decimal] == ["1", None, None, None, None]


def test_approval_page_has_both_supervisors():
    document = open_kp()
    signatures = document.tables[0]
    left, right = (cell.text for cell in signatures.rows[0].cells)
    assert "Pembimbing Akademik" in left and "Dr. Sari Lestari" in left and "12345678" in left
    assert "Pembimbing Lapangan" in right and "Budi Santoso" in right and "87654321" in right


def test_cover_starts_with_report_name_and_shows_company_period():
    texts = [p.text for p in open_kp().paragraphs]
    assert "LAPORAN KERJA PRAKTIK" in texts
    assert "PT CONTOH TELEKOMUNIKASI" in texts
    assert "Periode 23 Mei - 1 Juli 2026" in texts


def test_lists_of_figures_and_tables_are_word_fields():
    codes = " ".join(n.text for n in open_kp().element.iter(qn("w:instrText")))
    assert 'TOC \\h \\z \\c "Gambar"' in codes
    assert 'TOC \\h \\z \\c "Tabel"' in codes
    assert "SEQ Gambar \\* ARABIC \\r 1" in codes


def test_general_guideline_keeps_numbers_at_the_bottom():
    data = raw_payload()
    document = Document(io.BytesIO(render_docx(ProjectPayload.model_validate(data))))
    assert len(document.sections) == 3
    assert "PAGE" in document.sections[2].footer._element.xml
    assert "PAGE" not in document.sections[2].header._element.xml
