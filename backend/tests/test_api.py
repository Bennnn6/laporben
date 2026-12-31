import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import app.main as api
from app.main import app
from app.schema import MAX_BLOCKS
from tests.factory import paragraph, raw_payload

client = TestClient(app)


def test_health():
    assert client.get("/api/health").json() == {"status": "ok"}


def test_exports_return_named_files():
    for kind, prefix in (("docx", "Laporan"), ("pptx", "Slide")):
        response = client.post(f"/api/export/{kind}", json=raw_payload())
        assert response.status_code == 200
        assert response.content[:2] == b"PK"
        expected = f'filename="{prefix}_1234567890_Pengukuran-Sinyal-WiFi.{kind}"'
        assert expected in response.headers["content-disposition"]


def test_validation_errors_are_readable():
    data = raw_payload()
    data["identity"]["title"] = ""
    response = client.post("/api/export/docx", json=data)
    assert response.status_code == 422
    assert response.json() == {
        "errors": [{"path": "identity.title", "message": "Judul wajib diisi"}]
    }


def test_broken_image_names_the_figure():
    data = raw_payload()
    data["chapters"][2]["sections"][0]["blocks"][2]["image"] = "data:image/png;base64,AAAA"
    response = client.post("/api/export/pptx", json=data)
    assert response.status_code == 422
    error = response.json()["errors"][0]
    assert error["path"] == "f1"
    assert error["message"].startswith("Gambar 3.1:")


def test_preview_returns_labels_and_slides():
    body = client.post("/api/preview", json=raw_payload()).json()
    assert body["assets"]["t1"] == "Tabel 3.1"
    assert body["citations"]["andi"] == "[1]"
    assert body["bibliography"][0]["key"] == "andi"
    assert body["slides"][0]["kind"] == "title"


def test_preview_works_while_the_draft_is_unfinished():
    data = raw_payload()
    data["identity"].update(title="", author="")
    data["references"][0]["title"] = ""
    data["chapters"][0]["title"] = ""
    assert client.post("/api/preview", json=data).status_code == 200


def test_committed_openapi_is_current():
    path = Path(__file__).parents[2] / "frontend" / "lib" / "openapi.json"
    assert json.loads(path.read_text(encoding="utf-8")) == app.openapi()


@pytest.mark.parametrize(
    "name", ["contoh.json", "contoh-kp.json", "contoh-tubes.json", "contoh-capstone.json"]
)
def test_bundled_sample_exports_cleanly(name):
    path = Path(__file__).parents[2] / "frontend" / "public" / name
    sample = json.loads(path.read_text(encoding="utf-8"))
    for kind in ("docx", "pptx"):
        assert client.post(f"/api/export/{kind}", json=sample).status_code == 200


def test_designs_show_the_users_own_slides_in_every_theme():
    samples = client.post("/api/designs", json=raw_payload()).json()
    assert len({sample["theme"]["id"] for sample in samples}) == 7
    for sample in samples:
        assert [slide["title"] for slide in sample["slides"]] == [
            "Pengukuran Sinyal WiFi",
            "Latar Belakang",
        ]


def test_preview_carries_the_resolved_theme():
    data = raw_payload(slides={"theme": "malam", "accent": "#1F6B4F"})
    theme = client.post("/api/preview", json=data).json()["theme"]
    assert theme["id"] == "malam"
    assert theme["colors"]["accent"] != "#1F6B4F"  # diterangkan supaya terbaca di latar gelap


def test_preview_cover_matches_the_report():
    data = raw_payload()
    data["identity"].update(doc_type="tugas_besar", logo="ada", members=[{"name": "Dina"}])
    data["format"]["guideline"] = "telkom"
    cover = client.post("/api/preview", json=data).json()["cover"]
    assert cover[0][0]["text"] == "TUGAS BESAR"
    assert cover[1] == []
    assert "Dina\t" in [line["text"] for line in cover[2]]


def cover_parts(**identity) -> list[dict]:
    data = raw_payload()
    data["identity"].update(identity)
    cover = client.post("/api/preview", json=data).json()["cover"]
    return [part for group in cover for line in group for part in line["parts"]]


def test_preview_cover_says_which_field_each_text_belongs_to():
    parts = cover_parts(doc_type="tugas_besar", course="Radio", members=[{"name": "Dina"}])
    found = {part["field"]: part for part in parts if part["field"]}
    assert found["course"]["text"] == "Radio"
    assert not found["course"]["caps"]
    assert found["title"]["caps"]
    assert found["members.0.name"]["text"] == "Dina"
    assert found["members.0.student_id"]["text"] == ""
    prefix = next(part for part in parts if "memenuhi tugas" in part["text"])
    assert prefix["field"] is None


def test_preview_cover_keeps_a_place_for_empty_fields():
    fields = [part["field"] for part in cover_parts(supervisor="", faculty="", year=None)]
    assert {"supervisor", "faculty", "year", "study_program"} <= set(fields)


def test_preview_cover_does_not_repeat_the_program_prefix():
    parts = cover_parts(study_program="Program Studi Fisika")
    assert not [part for part in parts if part["text"].startswith("Prodi")]


def test_cover_uses_the_name_of_the_template():
    data = raw_payload()
    data["identity"].update(doc_type="makalah", doc_label="Proposal Kegiatan")
    cover = client.post("/api/preview", json=data).json()["cover"]
    assert cover[0][0]["text"] == "PROPOSAL KEGIATAN"


def test_preview_has_no_slides_when_only_the_report_is_wanted():
    data = raw_payload(slides={"enabled": False})
    body = client.post("/api/preview", json=data).json()
    assert body["slides"] == []
    assert body["cover"]


def test_slides_are_made_unless_switched_off():
    assert client.post("/api/preview", json=raw_payload()).json()["slides"]


def test_activity_reports_name_a_supervisor_instead_of_a_lecturer():
    def roles(label: str) -> str:
        parts = cover_parts(doc_type="makalah", doc_label=label, supervisor="Nama")
        return " ".join(part["text"] for part in parts)

    assert "Dosen Pembimbing:" in roles("Proposal Kegiatan")
    assert "Dosen Pengampu:" in roles("Studi Kasus")


@pytest.mark.parametrize("char", ["\x00", "\x02", "\x0b", "\x0c", "\x1f", "\ufffe", "\ud800"])
def test_hidden_characters_from_a_pdf_do_not_break_the_file(char):
    data = raw_payload()
    data["identity"]["title"] = f"Sinyal{char}WiFi"
    data["chapters"][0]["sections"][0]["blocks"][0]["text"] = f"Teks{char} dari PDF."
    data["chapters"][2]["sections"][0]["blocks"][1]["rows"][0][0] = f"1{char}"
    data["chapters"][0]["sections"][1]["blocks"][0]["items"] = [f"Berapa{char}?"]
    data["references"][0]["authors"] = [f"Andi{char}"]
    body = json.dumps(data)
    for kind in ("docx", "pptx"):
        response = client.post(
            f"/api/export/{kind}", content=body, headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200


def test_page_break_from_a_pdf_still_separates_words():
    data = raw_payload()
    data["identity"]["title"] = "Sinyal\x0cWiFi"
    title = client.post("/api/preview", json=data).json()["slides"][0]["title"]
    assert title == "Sinyal WiFi"


def test_unexpected_failure_reaches_the_web_app(monkeypatch):
    def fail(_):
        raise RuntimeError("rusak")

    monkeypatch.setattr(api, "render_docx", fail)
    origin = "http://localhost:3000"
    response = client.post("/api/export/docx", json=raw_payload(), headers={"Origin": origin})
    assert response.status_code == 500
    assert response.headers["access-control-allow-origin"] == origin
    assert response.json()["errors"][0]["message"] == "File gagal dibuat"


def with_blocks(count: int) -> dict:
    data = raw_payload()
    section = data["chapters"][1]["sections"][0]
    data["chapters"][1]["sections"] = [
        {
            **section,
            "id": f"x{start}",
            "blocks": [paragraph(f"b{i}", "") for i in range(start, min(start + 300, count))],
        }
        for start in range(0, count, 300)
    ]
    return data


def test_report_length_is_limited():
    assert client.post("/api/preview", json=with_blocks(MAX_BLOCKS - 100)).status_code == 200
    response = client.post("/api/preview", json=with_blocks(MAX_BLOCKS + 1))
    assert response.status_code == 422
    assert "terlalu panjang" in response.json()["errors"][0]["message"]


def test_repeated_ids_are_named():
    data = raw_payload()
    data["chapters"][1]["sections"][0]["blocks"].append(paragraph("p2", "Lagi"))
    response = client.post("/api/preview", json=data)
    assert "“p2”" in response.json()["errors"][0]["message"]
