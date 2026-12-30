from app.core.slides import build_slides
from app.schema import ProjectPayload
from tests.factory import image_url, paragraph, payload, raw_payload, section


def titles(slides):
    return [slide.title for slide in slides]


def with_background(*blocks, slide_points=None):
    data = raw_payload()
    data["chapters"][0]["sections"][0] = section(
        "s1", "Latar Belakang", *blocks, role="background", slide_points=slide_points
    )
    return ProjectPayload.model_validate(data)


def test_slide_flow_follows_the_academic_order():
    assert titles(build_slides(payload())) == [
        "Pengukuran Sinyal WiFi",
        "Isi Presentasi",
        "Latar Belakang",
        "Rumusan Masalah dan Tujuan",
        "Hasil Pengukuran",
        "Hasil Pengukuran",
        "Kesimpulan dan Saran",
        "Terima kasih",
    ]


def test_theory_chapter_appears_when_switched_on():
    data = raw_payload()
    data["chapters"][1]["in_slides"] = True
    assert "RSSI" in titles(build_slides(ProjectPayload.model_validate(data)))


def test_no_slide_has_more_than_five_points():
    points = [f"Poin {n}" for n in range(12)]
    slides = build_slides(with_background(paragraph("p1", "Teks."), slide_points=points))
    background = [s for s in slides if s.title.startswith("Latar Belakang")]
    assert [len(s.columns[0].points) for s in background] == [4, 4, 4]
    assert background[1].title == "Latar Belakang (lanjutan)"


def test_notes_keep_the_full_text():
    text = " ".join(f"Kalimat ke-{n} menjelaskan hal lain." for n in range(20))
    slides = build_slides(with_background(paragraph("p1", text)))
    assert text in slides[2].notes


def test_every_paragraph_reaches_the_notes_once():
    blocks = [paragraph(f"q{n}", f"Isi paragraf {n} yang lengkap.") for n in range(9)]
    slides = build_slides(with_background(*blocks))
    notes = "\n".join(slide.notes for slide in slides)
    for n in range(9):
        assert notes.count(f"Isi paragraf {n} yang lengkap.") == 1


def test_asset_slide_uses_report_number_and_nearby_text():
    slides = build_slides(payload())
    table, figure = (s for s in slides if s.kind == "asset")
    assert (table.asset_id, table.caption) == ("t1", "Tabel 3.1 Hasil RSSI")
    assert table.columns[0].points[0].text == "Nilai rata-rata ada di Tabel 3.1"
    assert (figure.asset_id, figure.columns) == ("f1", [])


def test_figure_without_image_gets_no_slide():
    data = raw_payload()
    data["chapters"][2]["sections"][0]["blocks"][2]["image"] = None
    slides = build_slides(ProjectPayload.model_validate(data))
    assert [s.asset_id for s in slides if s.kind == "asset"] == ["t1"]


def test_empty_sections_are_skipped():
    slides = build_slides(with_background(paragraph("p1", "  ")))
    assert "Latar Belakang" not in titles(slides)


def test_points_remember_their_source_sentence():
    point = build_slides(payload())[2].columns[0].points[1]
    assert (point.block_id, point.sentence, point.text) == ("p1", 1, "Dinding ikut")


def test_method_figure_is_kept_with_manual_points():
    data = raw_payload()
    target = data["chapters"][2]["sections"][0]
    target["slide_points"] = ["Poin saya"]
    target["blocks"][2]["image"] = image_url()
    slides = build_slides(ProjectPayload.model_validate(data))
    result = [s for s in slides if s.title.startswith("Hasil")]
    assert [s.kind for s in result] == ["points", "asset", "asset"]
    assert result[1].columns == []


def steps(count):
    return {
        "type": "list",
        "id": "p1",
        "ordered": True,
        "items": [f"Langkah {n}" for n in range(1, count + 1)],
    }


def test_ordered_steps_keep_every_item_and_number():
    slides = build_slides(with_background(steps(8)))
    background = [s for s in slides if s.title.startswith("Latar Belakang")]
    assert [s.columns[0].start for s in background] == [1, 5]
    assert sum(len(s.columns[0].points) for s in background) == 8


def test_long_objectives_get_their_own_slides_instead_of_being_cut():
    data = raw_payload()
    data["chapters"][0]["sections"][2]["blocks"][0]["items"] = [f"Tujuan {n}" for n in range(7)]
    slides = build_slides(ProjectPayload.model_validate(data))
    shown = [p.text for s in slides for c in s.columns for p in c.points if "Tujuan" in p.text]
    assert len(shown) == 7


def test_asset_slide_drops_sentences_that_only_point_at_the_asset():
    data = raw_payload()
    data["chapters"][2]["sections"][0]["blocks"][0]["text"] = (
        "Hasil tercantum pada [#t1]. Penurunan pada [#t1] mencapai 18 dB."
    )
    table = next(s for s in build_slides(ProjectPayload.model_validate(data)) if s.kind == "asset")
    assert [p.text for p in table.columns[0].points] == ["Penurunan mencapai 18 dB"]
    assert "Hasil tercantum pada Tabel 3.1." in table.notes
