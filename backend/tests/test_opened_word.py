"""Yang dibutuhkan laporan hasil buka file Word."""

import gzip
import json

from docx.oxml.ns import qn
from fastapi.testclient import TestClient

from app.core.citations import Bibliography
from app.main import MAX_BODY, app
from app.schema import ProjectPayload, Reference
from tests.factory import raw_payload
from tests.test_coursework import coursework, render

client = TestClient(app)
TEXT = "A. Penulis, *Judul Buku*, 2020. [Daring]. Tersedia: https://contoh.id."


def manual(key="p1", text=TEXT) -> dict:
    return {"key": key, "type": "manual", "text": text}


def test_manual_reference_is_printed_as_written():
    references = [Reference.model_validate(manual())]
    bibliography = Bibliography(references, "ieee", ["Lihat [@p1]."])
    assert bibliography.cite("p1") == "[1]"
    runs = bibliography.entries[0].runs
    assert "".join(run.text for run in runs) == TEXT.replace("*", "")
    assert [run.text for run in runs if run.italic] == ["Judul Buku"]


def test_manual_reference_has_an_apa_label():
    entries = [manual(text="Wijaya, A. (2021). Judul."), manual("p2", "Tanpa tahun")]
    references = [Reference.model_validate(entry) for entry in entries]
    bibliography = Bibliography(references, "apa", [])
    assert bibliography.cite("p1") == "(Wijaya, 2021)"
    assert bibliography.cite("p2") == "(Tanpa tahun, t.t.)"


def test_manual_reference_needs_text_instead_of_a_title():
    data = raw_payload(references=[manual()])
    assert client.post("/api/export/docx", json=data).status_code == 200
    data["references"][0]["text"] = " "
    response = client.post("/api/export/docx", json=data)
    assert response.json()["errors"][0]["path"] == "references.0.text"


def test_citations_inside_a_table_count_for_the_order():
    data = raw_payload(references=[manual("a", "Satu."), manual("b", "Dua.")])
    data["chapters"][0]["sections"][0]["blocks"] = [
        {"type": "table", "id": "t9", "headers": ["Nilai"], "rows": [["12 [@b]"]]},
        {"type": "paragraph", "id": "p9", "text": "Lihat [@a]."},
    ]
    citations = client.post("/api/preview", json=data).json()["citations"]
    assert citations == {"b": "[1]", "a": "[2]"}


def test_unnumbered_equation_does_not_take_a_number():
    blocks = [
        {"type": "equation", "id": "e1", "text": "a = 1 + 2", "numbered": False},
        {"type": "equation", "id": "e2", "text": "b = a"},
    ]
    equations = [p for p in render(coursework(blocks)).paragraphs if p._p.findall(qn("m:oMath"))]
    assert [p.text.strip() for p in equations] == ["", "(3.1)"]
    preview = client.post("/api/preview", json=coursework(blocks)).json()
    assert "e1" not in preview["assets"] and "e1" in preview["equations"]


def test_long_cells_are_kept():
    data = raw_payload()
    data["chapters"][0]["sections"][0]["blocks"] = [
        {"type": "table", "id": "t9", "headers": ["Uraian"], "rows": [["kata " * 200]]}
    ]
    assert ProjectPayload.model_validate(data)


def test_compressed_body_is_accepted_and_bounded():
    headers = {"Content-Encoding": "gzip", "Content-Type": "application/json"}
    body = gzip.compress(json.dumps(raw_payload()).encode())
    assert client.post("/api/export/docx", content=body, headers=headers).status_code == 200
    bomb = gzip.compress(b" " * (MAX_BODY + 1))
    assert client.post("/api/export/docx", content=bomb, headers=headers).status_code == 413
    broken = client.post("/api/export/docx", content=b"bukan gzip", headers=headers)
    assert broken.status_code == 400
