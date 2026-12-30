"""Tugas besar Telkom: sampul, tata letak, sumber tabel, dan rumus."""

import io

import pytest
from docx import Document
from docx.oxml.ns import qn
from fastapi.testclient import TestClient

from app.core.formula import parse_formula
from app.core.slides import build_slides
from app.docx_engine import render_docx
from app.main import app
from app.schema import ProjectPayload
from tests.factory import raw_payload

client = TestClient(app)


def coursework(blocks=(), **identity) -> dict:
    data = raw_payload()
    data["identity"].update(doc_type="tugas_besar", university="Universitas Telkom", city="Bandung")
    data["identity"].update(study_program="S1 Teknik Telekomunikasi", **identity)
    data["format"].update(guideline="telkom", margin="2.54")
    data["chapters"][2]["sections"][0]["blocks"].extend(blocks)
    return data


def render(data):
    return Document(io.BytesIO(render_docx(ProjectPayload.model_validate(data))))


def flat(node) -> str:
    return node.text + "".join(flat(child) for child in node.children)


def test_cover_names_the_course_and_leaves_out_the_city():
    data = coursework(title="Perancangan *Capacity Planning*", course="Sistem Komunikasi Seluler")
    lines = [p for p in render(data).paragraphs if p.style.name == "Sampul"]
    texts = [p.text for p in lines]
    assert texts[:3] == [
        "TUGAS BESAR",
        "SISTEM KOMUNIKASI SELULER",
        "PERANCANGAN CAPACITY PLANNING",
    ]
    assert [run.text for run in lines[2].runs if run.italic] == ["CAPACITY PLANNING"]
    assert "PROGRAM STUDI S1 TEKNIK TELEKOMUNIKASI" in texts
    assert "BANDUNG" not in texts


def test_title_marks_stay_out_of_file_details_and_slides():
    data = coursework(title="Uji *Throughput*")
    assert render(data).core_properties.title == "Uji Throughput"
    assert build_slides(ProjectPayload.model_validate(data))[0].title == "Uji Throughput"


def test_layout_follows_the_coursework_example():
    document = render(coursework())
    assert document.styles["Heading 1"].font.size.pt == 12
    assert document.styles["Body Text"].paragraph_format.first_line_indent.cm == pytest.approx(
        1.27, abs=0.01
    )
    caption = next(p for p in document.paragraphs if p.style.name == "Caption")
    bold = "".join(run.text for run in caption.runs if run.bold)
    assert bold.startswith("Tabel") and "Hasil" not in bold


def test_source_is_printed_under_the_table_and_counts_as_a_citation():
    data = coursework()
    table = next(
        b
        for c in data["chapters"]
        for s in c["sections"]
        for b in s["blocks"]
        if b["type"] == "table"
    )
    table["source"] = "diolah dari [@andi]"
    document = render(data)
    after = document.tables[-1]._tbl.getnext()
    text = "".join(node.text or "" for node in after.iter(qn("w:t")))
    assert text.startswith("Sumber: diolah dari [") and text.endswith("]")
    table["source"] = "Sumber: hasil perhitungan"
    texts = [p.text for p in render(data).paragraphs]
    assert "Sumber: hasil perhitungan" in texts


def test_equations_are_numbered_and_can_be_referenced():
    blocks = [
        {"type": "equation", "id": "e1", "text": "P_n = P_0 * (1 + r)^n"},
        {"type": "equation", "id": "e2", "text": "A = B / C"},
        {"type": "paragraph", "id": "rujuk", "text": "Lihat [#e2]."},
    ]
    data = coursework(blocks)
    document = render(data)
    equations = [p for p in document.paragraphs if p._p.findall(qn("m:oMath"))]
    assert [p.text.strip() for p in equations] == ["(3.1)", "(3.2)"]
    assert "Lihat Persamaan (3.2)." in [p.text for p in document.paragraphs]
    preview = client.post("/api/preview", json=data).json()
    assert preview["assets"]["e1"] == "Persamaan (3.1)"
    assert preview["equations"]["e2"]["children"][-1]["kind"] == "frac"


def test_empty_equation_is_not_printed():
    document = render(coursework([{"type": "equation", "id": "e1", "text": " "}]))
    assert not document.element.body.findall(".//" + qn("m:oMath"))


@pytest.mark.parametrize(
    ("source", "kinds", "text"),
    [
        ("P_n", ["sub"], "Pn"),
        ("x^2", ["sup"], "x2"),
        ("P_0^2", ["subsup"], "P02"),
        ("10^-3", ["sup"], "10−3"),
        ("P_{rx,max}", ["sub"], "Prx,max"),
        ("(a + b) / c", ["frac"], "a+bc"),
        ("sqrt(x)", ["sqrt"], "x"),
        ("alpha * 3.600", ["text", "text", "text"], "α×3.600"),
        ("a <= b", ["text", "text", "text"], "a≤b"),
    ],
)
def test_formula_notation(source, kinds, text):
    row = parse_formula(source)
    assert [node.kind for node in row.children] == kinds
    assert flat(row) == text


def test_words_in_a_formula_keep_their_space():
    assert flat(parse_formula("P = 10 log N ≈ 164.866 jiwa")) == "P=10\xa0log\xa0N≈164.866\xa0jiwa"
    assert flat(parse_formula("NT (Mbps)")) == "NT\xa0(Mbps)"
    assert flat(parse_formula("a + (b) * c")) == "a+(b)×c"


@pytest.mark.parametrize(
    "source", ["(", ")", "a_", "^", "/", "a / ", "{", "}", "(" * 300, "a" + "^{b" * 90, "√", "_^/"]
)
def test_unfinished_formula_never_fails(source):
    data = coursework([{"type": "equation", "id": "e1", "text": source}])
    render(data)
    assert client.post("/api/preview", json=data).status_code == 200


def test_sentence_that_continues_an_equation_is_not_indented():
    blocks = [
        {"type": "equation", "id": "e1", "text": "a = b"},
        {"type": "paragraph", "id": "lanjut", "text": "dengan *a* hasil.\nParagraf baru."},
    ]
    paragraphs = {p.text: p.paragraph_format for p in render(coursework(blocks)).paragraphs}
    assert paragraphs["dengan a hasil."].first_line_indent == 0
    assert paragraphs["Paragraf baru."].first_line_indent is None
