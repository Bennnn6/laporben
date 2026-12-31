"""Laporan Telkom University: KP (panduan FTE 2022), TA, tugas besar, dan praktikum."""

import io

import pytest
from docx import Document
from docx.oxml.ns import qn

from app.core.slides import build_slides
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
    data["format"].update(guideline="telkom", page_number="kanan_atas")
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


# Tugas besar, tugas akhir, dan praktikum

MEMBERS = [
    {"name": "Dina Ayu", "student_id": "222"},
    {"name": "Fajar Nugraha", "student_id": "333"},
]


def telkom(doc_type, front=None, **identity):
    data = raw_payload()
    data["identity"].update(doc_type=doc_type, university="Universitas Telkom", city="Bandung")
    data["identity"].update(identity)
    data["format"]["guideline"] = "telkom"
    data["front_matter"] = front or {}
    return ProjectPayload.model_validate(data)


def cover_lines(payload):
    document = Document(io.BytesIO(render_docx(payload)))
    texts = [p.text for p in document.paragraphs]
    end = next(i for i, p in enumerate(document.paragraphs) if p.style.name.startswith("Judul"))
    return [text for text in texts[:end] if text]


def test_group_cover_lists_every_member_with_class():
    lines = cover_lines(
        telkom("tugas_besar", members=MEMBERS, group_name="Kelompok 3", class_name="TT-46-01")
    )
    assert lines[0] == "TUGAS BESAR"
    start = lines.index("Disusun oleh:")
    assert lines[start + 1 : start + 6] == [
        "Kelompok 3",
        "Raka Pratama\t1234567890",
        "Dina Ayu\t222",
        "Fajar Nugraha\t333",
        "Kelas TT-46-01",
    ]
    assert lines[-2:] == ["UNIVERSITAS TELKOM", "2026"]


def test_member_without_number_stays_in_the_name_column():
    members = [{"name": "Dina Ayu", "student_id": ""}, {"name": "Fajar", "student_id": "333"}]
    lines = cover_lines(telkom("tugas_besar", members=members))
    assert "Dina Ayu\t" in lines and "Fajar\t333" in lines


def test_thesis_cover_follows_the_study_program_template():
    lines = cover_lines(telkom("ta", title_en="WiFi Signal Measurement"))
    assert lines[:3] == ["PENGUKURAN SINYAL WIFI", "(WIFI SIGNAL MEASUREMENT)", "TUGAS AKHIR"]


def test_thesis_front_pages():
    front = {"approval": True, "originality": True, "abstract": "Isi.", "abstract_en": "Text."}
    payload = telkom("ta", front, title_en="WiFi", supervisor_2="Dr. Budi", supervisor_2_id="99")
    document = Document(io.BytesIO(render_docx(payload)))
    assert front_titles(document) == [
        "LEMBAR PENGESAHAN",
        "LEMBAR PERNYATAAN ORISINALITAS",
        "ABSTRAK",
        "ABSTRACT",
        "DAFTAR ISI",
    ]
    left, right = (cell.text for cell in document.tables[0].rows[0].cells)
    assert "Pembimbing I" in left and "Dr. Sari Lestari" in left
    assert "Pembimbing II" in right and "Dr. Budi" in right


def test_page_number_position_is_its_own_choice():
    payload = telkom("tugas_besar")
    document = Document(io.BytesIO(render_docx(payload)))
    assert "PAGE" in document.sections[-1].footer._element.xml
    assert len(document.sections) == 3


def test_numbered_headings_continue_on_the_same_page():
    payload = telkom("praktikum")
    payload.format.chapter_style = "angka"
    document = Document(io.BytesIO(render_docx(payload)))
    headings = [p.text for p in document.paragraphs if p.style.name == "Heading 1"]
    assert headings[0] == "1\tPendahuluan"
    assert headings[-1] == "Daftar Pustaka"
    assert document.styles["Heading 1"].paragraph_format.page_break_before is False
    toc = [p.text for p in document.paragraphs if p.style.name == "toc 1"]
    assert toc[0].startswith("1 Pendahuluan")


def test_large_group_cover_stays_on_one_page():
    many = [{"name": f"Anggota Bernama Panjang {n}", "student_id": "1" * 12} for n in range(9)]
    payload = telkom("tugas_besar", members=many, group_name="Kelompok 1", class_name="TT-46-01")
    document = Document(io.BytesIO(render_docx(payload)))
    cover = []
    for paragraph in document.paragraphs:
        if paragraph.style.name.startswith("Judul"):
            break
        cover.append(paragraph)
    height = sum(
        (p.paragraph_format.space_before.cm if p.paragraph_format.space_before else 0)
        + (p.runs[0].font.size.cm * 1.35 if p.runs else 0)
        for p in cover
    )
    assert height < 23.7


def test_slides_introduce_the_whole_group():
    payload = telkom("tugas_besar", members=MEMBERS, group_name="Kelompok 3")
    opening = build_slides(payload)[0]
    assert opening.info[0] == "Kelompok 3"
    assert opening.info[1:4] == [
        "Raka Pratama / 1234567890",
        "Dina Ayu / 222",
        "Fajar Nugraha / 333",
    ]
    assert build_slides(payload)[-1].info == ["Kelompok 3"]


def test_thesis_ignores_fields_left_over_from_a_group_assignment():
    payload = telkom(
        "ta",
        members=[{"name": "Dina", "student_id": "2"}],
        group_name="Kelompok 1",
        class_name="TT-00-01",
        assistant="Nama Asisten",
        course="Komunikasi Nirkabel",
    )
    printed = " ".join(cover_lines(payload))
    for leftover in ("Dina", "Kelompok 1", "TT-00-01", "Nama Asisten", "Komunikasi Nirkabel"):
        assert leftover not in printed
    assert [member.name for member in payload.identity.authors()] == [payload.identity.author]


def test_only_lab_reports_name_the_assistant():
    assert "Nama Asisten" in cover_lines(telkom("praktikum", assistant="Nama Asisten"))
    assert "Nama Asisten" not in cover_lines(telkom("makalah", assistant="Nama Asisten"))


def test_thesis_cover_is_the_same_for_other_universities():
    payload = telkom("ta", title_en="English Title")
    payload.format.guideline = "umum"
    assert "(ENGLISH TITLE)" in cover_lines(payload)


@pytest.mark.parametrize("members", [[], MEMBERS])
def test_cover_fills_the_page(members):
    """Tinggi baris Times New Roman 1,15 spasi adalah 1,27 kali ukuran hurufnya."""
    document = Document(io.BytesIO(render_docx(telkom("tugas_besar", members=members))))
    cover = []
    for paragraph in document.paragraphs:
        if paragraph.style.name.startswith("Judul"):
            break
        cover.append(paragraph)
    before = [p.paragraph_format.space_before.cm for p in cover if p.paragraph_format.space_before]
    height = sum(before) + sum(p.runs[0].font.size.cm * 1.27 for p in cover if p.text)
    assert 21 < height < 23.7
    assert max(before) == before[-1], "jarak terbesar ada di atas nama program studi"


def test_thesis_carries_its_own_name():
    data = raw_payload()
    data["identity"].update(doc_type="ta", doc_label="Skripsi")
    data["front_matter"] = {"approval": True}
    document = Document(io.BytesIO(render_docx(ProjectPayload.model_validate(data))))
    texts = [paragraph.text for paragraph in document.paragraphs]
    assert texts.count("SKRIPSI") == 2
    assert "Diajukan sebagai salah satu syarat kelulusan" in texts
    assert "Telah disetujui dan disahkan sebagai Buku Skripsi" in texts
