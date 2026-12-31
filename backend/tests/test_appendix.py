"""Lampiran: setelah daftar pustaka, bernomor huruf, dan tidak masuk slide."""

import io

import pytest
from docx import Document

from app.core.numbering import number_assets
from app.core.slides import build_slides
from app.docx_engine import render_docx
from app.docx_engine.toc import toc_entries
from app.schema import ProjectPayload
from tests.factory import raw_payload


def with_appendix(**report_format):
    data = raw_payload()
    data["format"].update(report_format)
    table = {
        "type": "table",
        "id": "tabel-lampiran",
        "caption": "Data",
        "headers": ["A"],
        "rows": [["1"]],
    }
    text = {"type": "paragraph", "id": "teks-lampiran", "text": "Lihat [#tabel-lampiran]."}
    # Sengaja ditaruh di depan: letaknya di naskah ditentukan perannya.
    data["chapters"].insert(
        0,
        {
            "id": "lamp",
            "role": "appendix",
            "title": "Data Mentah",
            "sections": [{"id": "lamp-1", "title": "Hasil Ukur", "blocks": [table, text]}],
        },
    )
    return ProjectPayload.model_validate(data)


def headings(payload):
    document = Document(io.BytesIO(render_docx(payload)))
    return [p.text for p in document.paragraphs if p.style.name.startswith("Heading")], document


def test_appendix_comes_after_references_with_a_letter():
    found, document = headings(with_appendix())
    assert found[0] == "BAB I\nPENDAHULUAN"
    assert found[-3:] == ["DAFTAR PUSTAKA", "LAMPIRAN A\nDATA MENTAH", "A.1\tHasil Ukur"]
    texts = [p.text for p in document.paragraphs]
    assert "Tabel A.1 Data" in texts
    assert "Lihat Tabel A.1." in texts


def test_plain_numbering_writes_appendix_on_one_line():
    found, _ = headings(with_appendix(chapter_style="angka"))
    assert found[0].startswith("1\t")
    assert found[-2:] == ["Lampiran A. Data Mentah", "A.1\tHasil Ukur"]


def test_contents_follow_the_same_order():
    titles = [text for _, text in toc_entries(with_appendix(), True)]
    assert titles[-3:] == ["DAFTAR PUSTAKA", "LAMPIRAN A DATA MENTAH", "A.1\tHasil Ukur"]


def test_appendix_does_not_shift_chapter_numbers_or_reach_slides():
    payload = with_appendix()
    without = {k: v for k, v in number_assets(payload).items() if k != "tabel-lampiran"}
    assert without == number_assets(ProjectPayload.model_validate(raw_payload()))
    assert "Data Mentah" not in str(build_slides(payload))


@pytest.mark.parametrize("doc", ["CD-1", "CD-3"])
def test_capstone_references_carry_the_next_number(doc):
    data = raw_payload()
    data["identity"].update(doc_type="capstone", capstone_doc=doc)
    data["format"]["chapter_style"] = "angka"
    payload = ProjectPayload.model_validate(data)
    number = len(payload.chapters) + 1
    assert headings(payload)[0][-1] == f"{number}\tDaftar Pustaka"
    assert toc_entries(payload, True)[-1][1] == f"{number} Daftar Pustaka"


def test_figure_keeps_its_drawing_recipe():
    figure = {"type": "figure", "id": "g", "caption": "Alir", "drawing": '{"kind":"alir"}'}
    data = raw_payload()
    data["chapters"][0]["sections"][0]["blocks"].append(figure)
    assert ProjectPayload.model_validate(data)
