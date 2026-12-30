import io

import pytest
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn

from app.docx_engine import render_docx
from app.schema import ProjectPayload
from tests.factory import image_url, payload, raw_payload


def open_docx(source=None):
    return Document(io.BytesIO(render_docx(source or payload())))


def index_of(document, text):
    return next(i for i, p in enumerate(document.paragraphs) if p.text == text)


@pytest.mark.parametrize(("margin", "left"), [("4-3-3-3", 4), ("3-3-3-3", 3)])
def test_margins(margin, left):
    data = raw_payload()
    data["format"]["margin"] = margin
    for part in open_docx(ProjectPayload.model_validate(data)).sections:
        found = [part.left_margin, part.top_margin, part.right_margin, part.bottom_margin]
        assert [round(side.cm, 2) for side in found] == [left, 3, 3, 3]
        assert (round(part.page_width.cm, 1), round(part.page_height.cm, 1)) == (21.0, 29.7)


@pytest.mark.parametrize(
    ("font", "name", "size"), [("times", "Times New Roman", 12), ("arial", "Arial", 11)]
)
def test_font_is_consistent_in_every_style(font, name, size):
    data = raw_payload()
    data["format"].update(font=font, spacing=1.15)
    document = open_docx(ProjectPayload.model_validate(data))
    assert document.styles["Normal"].font.size.pt == size
    assert document.styles["Body Text"].paragraph_format.line_spacing == 1.15
    for style in ("Normal", "Heading 1", "Heading 2", "Caption"):
        fonts = document.styles[style].element.rPr.rFonts
        assert fonts.get(qn("w:ascii")) == name
        assert fonts.get(qn("w:asciiTheme")) is None


def test_headings_have_hierarchy():
    document = open_docx()
    headings = [(p.style.name, p.text) for p in document.paragraphs if "Heading" in p.style.name]
    assert headings[:3] == [
        ("Heading 1", "BAB I\nPENDAHULUAN"),
        ("Heading 2", "1.1\tLatar Belakang"),
        ("Heading 2", "1.2\tRumusan Masalah"),
    ]
    assert headings[-1] == ("Heading 1", "DAFTAR PUSTAKA")


def test_body_is_justified_with_first_line_indent():
    style = open_docx().styles["Body Text"].paragraph_format
    assert style.alignment == WD_ALIGN_PARAGRAPH.JUSTIFY
    assert round(style.first_line_indent.cm, 1) == 1.0


def test_caption_sits_above_table_and_below_figure():
    document = open_docx()
    tags = []
    for child in document.element.body.iterchildren():
        if child.tag == qn("w:tbl"):
            tags.append("table")
        elif child.findall(".//" + qn("w:drawing")):
            tags.append("image")
        elif child.tag == qn("w:p"):
            text = "".join(node.text or "" for node in child.iter(qn("w:t")))
            if text in ("Tabel 3.1 Hasil RSSI", "Gambar 3.1 Grafik RSSI"):
                tags.append(text.split()[0])
    assert tags == ["Tabel", "table", "image", "Gambar"]


def test_toc_field_is_updated_on_open():
    document = open_docx()
    instructions = [node.text for node in document.element.iter(qn("w:instrText"))]
    assert any('TOC \\o "1-2"' in text for text in instructions)
    assert document.settings.element.find(qn("w:updateFields")) is not None
    toc = [p.text for p in document.paragraphs if p.style.name.startswith("toc")]
    assert toc[0].startswith("BAB I PENDAHULUAN")


def test_page_numbers_restart_after_front_matter():
    sections = open_docx().sections
    kinds = [s._sectPr.find(qn("w:pgNumType")) for s in sections]
    assert sections[0].footer.paragraphs[0].text == ""
    assert [k.get(qn("w:fmt")) for k in kinds[1:]] == ["lowerRoman", "decimal"]
    assert [k.get(qn("w:start")) for k in kinds[1:]] == ["1", "1"]


def test_cover_contains_identity():
    document = open_docx()
    cover = "\n".join(p.text for p in document.paragraphs[: index_of(document, "DAFTAR ISI")])
    for text in (
        "LAPORAN PRAKTIKUM",
        "PENGUKURAN SINYAL WIFI",
        "Raka Pratama",
        "1234567890",
        "Dr. Sari Lestari",
        "2026",
    ):
        assert text in cover


def test_wide_image_fits_the_text_area():
    data = raw_payload()
    data["chapters"][2]["sections"][0]["blocks"][2]["image"] = image_url(size=(3000, 600))
    shape = open_docx(ProjectPayload.model_validate(data)).inline_shapes[0]
    assert shape.width.cm <= 14.01
    assert round(shape.width / shape.height, 1) == 5.0


def test_each_ordered_list_restarts():
    document = open_docx()
    ids = {
        p.text: p._p.pPr.numPr.numId.val
        for p in document.paragraphs
        if p._p.pPr is not None and p._p.pPr.numPr is not None
    }
    assert ids["Berapa redamannya?"] != ids["Mengukur redaman."]


def test_references_follow_the_chosen_style():
    text = "\n".join(p.text for p in open_docx().paragraphs)
    assert "[1]\tA. Wijaya and B. Santoso" in text
    data = raw_payload()
    data["format"]["citation_style"] = "apa"
    text = "\n".join(p.text for p in open_docx(ProjectPayload.model_validate(data)).paragraphs)
    assert "terhadap jarak (Wijaya & Santoso, 2021)." in text


def test_minimal_draft_still_renders():
    data = raw_payload(references=[], chapters=[{"id": "c", "title": "Pendahuluan"}])
    data["identity"] = {"title": "A", "author": "B", "year": 2026}
    document = open_docx(ProjectPayload.model_validate(data))
    assert "DAFTAR PUSTAKA" not in [p.text for p in document.paragraphs]


def test_settings_follow_the_ooxml_schema():
    settings = open_docx().settings.element
    assert settings.find(qn("w:zoom")).get(qn("w:percent")) == "100"
    names = [child.tag.split("}")[1] for child in settings]
    assert names.index("updateFields") < names.index("compat")


def test_caption_numbers_restart_only_at_the_first_caption_of_a_chapter():
    data = raw_payload()
    blocks = data["chapters"][2]["sections"][0]["blocks"]
    blocks.append({**blocks[1], "id": "t2"})
    document = open_docx(ProjectPayload.model_validate(data))
    codes = [node.text.strip() for node in document.element.iter(qn("w:instrText"))]
    assert [code for code in codes if code.startswith("SEQ Tabel")] == [
        "SEQ Tabel \\* ARABIC \\r 1",
        "SEQ Tabel \\* ARABIC",
    ]
