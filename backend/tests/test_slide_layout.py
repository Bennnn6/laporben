"""Slide harus terisi, terbaca dari belakang kelas, dan memuat logo kampus."""

import io

import pytest
from pptx import Presentation

from app.core.slides import build_slides
from app.core.themes import THEMES
from app.pptx_engine import render_pptx
from app.schema import ProjectPayload
from tests.factory import image_url, paragraph, raw_payload, section

LISTS = [name for name, theme in THEMES.items() if theme.points == "list"]


def draft(theme="kampus", **identity):
    data = raw_payload(slides={"theme": theme, "accent": None})
    data["identity"].update(identity)
    return data


def build(data):
    return build_slides(ProjectPayload.model_validate(data))


def test_agenda_lists_the_chapters_that_are_presented():
    agenda = build(draft())[1]
    assert agenda.title == "Isi Presentasi"
    names = [point.text for point in agenda.columns[0].points]
    assert names == ["Pendahuluan", "Hasil dan Pembahasan", "Penutup"]
    assert agenda.columns[0].start == 1


def test_short_draft_has_no_agenda():
    data = draft()
    data["chapters"] = data["chapters"][:2]
    assert build(data)[1].title == "Latar Belakang"


@pytest.mark.parametrize("theme", THEMES)
def test_logo_is_on_every_slide_except_the_last(theme):
    data = draft(theme, logo=image_url(size=(600, 200)))
    deck = Presentation(io.BytesIO(render_pptx(ProjectPayload.model_validate(data))))
    for slide in list(deck.slides)[:-1]:
        logos = [s for s in slide.shapes if s.name == "Logo kampus"]
        assert len(logos) == 1
        logo, title = logos[0], slide.shapes.title
        assert (
            logo.left >= title.left + title.width
            or logo.top + logo.height <= title.top
            or logo.top >= title.top + title.height
            or logo.left + logo.width <= title.left
        )


@pytest.mark.parametrize("theme", LISTS)
def test_few_points_are_spread_and_large(theme):
    data = draft(theme)
    data["chapters"][0]["sections"][0]["blocks"] = [
        paragraph(f"q{n}", f"Kalimat pendek nomor {n}.") for n in range(3)
    ]
    column = build(data)[2].columns[0]
    assert column.size >= 24
    assert column.gap >= 20


@pytest.mark.parametrize("theme", THEMES)
def test_text_is_never_smaller_than_fourteen_points(theme):
    for slide in build(draft(theme)):
        for column in slide.columns:
            assert column.size >= 14


@pytest.mark.parametrize("theme", THEMES)
def test_small_table_is_readable_and_stays_in_its_place(theme):
    slide = next(s for s in build(draft(theme)) if s.table)
    assert slide.table.size >= 18
    assert sum(slide.table.heights) >= 1.4
    _, _, width, height = slide.asset_box
    assert sum(slide.table.widths) <= width + 0.01
    assert sum(slide.table.heights) <= height


def test_short_card_points_become_full_width_rows():
    slide = next(s for s in build(draft("kartu")) if s.kind == "points")
    assert slide.card_rows
    assert len({card[0] for card in slide.cards}) == 1


def children(count):
    parts = [section("a", "Desain Detail", paragraph("a1", "Desain dibagi menurut bagiannya."))]
    for n in range(count):
        parts.append(section(f"b{n}", f"Bagian {n}", paragraph(f"b{n}1", f"Isi bagian {n}.")))
        parts[-1]["level"] = 3
    data = draft()
    data["chapters"][0]["sections"] = parts
    return data


def test_two_short_subsections_share_a_slide_with_their_parent():
    slide = build(children(2))[2]
    assert (slide.kind, slide.title) == ("columns", "Desain Detail")
    assert [column.heading for column in slide.columns] == ["Bagian 0", "Bagian 1"]
    assert "Desain dibagi menurut bagiannya." in slide.notes
    assert "Isi bagian 1." in slide.notes


def test_other_numbers_of_subsections_keep_their_own_slides():
    titles = [slide.title for slide in build(children(3))[2:6]]
    assert titles == ["Desain Detail", "Bagian 0", "Bagian 1", "Bagian 2"]


def test_few_points_fill_the_slide_in_the_campus_design():
    data = draft()
    data["chapters"][0]["sections"][0]["blocks"] = [
        paragraph(f"q{n}", f"Kalimat pendek nomor {n}.") for n in range(2)
    ]
    slide = build(data)[2]
    bottom = slide.cards[-1][1] + slide.cards[-1][3]
    assert bottom >= 4.4


def test_cards_with_long_points_stay_readable():
    data = draft("kartu")
    long = "Kalimat uji ini cukup panjang supaya mengisi satu baris penuh di dalam kartu yang lebar"
    data["chapters"][0]["sections"][0]["blocks"] = [
        paragraph(f"q{n}", f"{long}.") for n in range(5)
    ]
    assert build(data)[2].columns[0].size >= 18
