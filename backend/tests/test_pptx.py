import io

from pptx import Presentation
from pptx.util import Inches

from app.core.slides import build_slides
from app.pptx_engine import render_pptx
from app.schema import ProjectPayload
from tests.factory import image_url, payload, raw_payload


def open_pptx(source=None):
    return Presentation(io.BytesIO(render_pptx(source or payload())))


def test_deck_is_widescreen_and_matches_the_plan():
    deck = open_pptx()
    assert (deck.slide_width, deck.slide_height) == (Inches(13.333), Inches(7.5))
    assert [s.shapes.title.text for s in deck.slides] == [s.title for s in build_slides(payload())]


def test_every_slide_has_speaker_notes():
    for slide in open_pptx().slides:
        assert slide.notes_slide.notes_text_frame.text.strip()


def test_nothing_leaves_the_slide():
    data = raw_payload()
    blocks = data["chapters"][2]["sections"][0]["blocks"]
    blocks[2]["image"] = image_url(size=(300, 3000))
    blocks[1]["rows"] = [[str(n), "x" * 60] for n in range(30)]
    deck = open_pptx(ProjectPayload.model_validate(data))
    for slide in deck.slides:
        for shape in slide.shapes:
            assert shape.left >= 0 and shape.top >= 0
            assert shape.left + shape.width <= deck.slide_width
            assert shape.top + shape.height <= deck.slide_height


def test_long_table_is_cut_with_a_pointer_to_the_report():
    data = raw_payload()
    data["chapters"][2]["sections"][0]["blocks"][1]["rows"] = [[str(n), "-1"] for n in range(30)]
    deck = open_pptx(ProjectPayload.model_validate(data))
    slide = next(s for s in deck.slides if any(shape.has_table for shape in s.shapes))
    table = next(shape.table for shape in slide.shapes if shape.has_table)
    assert len(table.rows) == 9
    text = " ".join(shape.text_frame.text for shape in slide.shapes if shape.has_text_frame)
    assert "8 dari 30 baris" in text


def test_no_empty_placeholders_are_left():
    for slide in open_pptx().slides:
        for shape in slide.placeholders:
            assert shape.has_text_frame and shape.text_frame.text.strip()


def test_images_have_alt_text():
    pictures = [s for slide in open_pptx().slides for s in slide.shapes if s.shape_type == 13]
    assert [p._element.nvPicPr.cNvPr.get("descr") for p in pictures] == ["Grafik RSSI"]
