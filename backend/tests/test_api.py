import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app
from tests.factory import raw_payload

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
    assert cover[0][0]["text"] == "LAPORAN TUGAS BESAR"
    assert cover[2] == []
    assert "Dina" in [line["text"] for line in cover[3]]


def test_preview_has_no_slides_when_only_the_report_is_wanted():
    data = raw_payload(slides={"enabled": False})
    body = client.post("/api/preview", json=data).json()
    assert body["slides"] == []
    assert body["cover"]


def test_slides_are_made_unless_switched_off():
    assert client.post("/api/preview", json=raw_payload()).json()["slides"]
