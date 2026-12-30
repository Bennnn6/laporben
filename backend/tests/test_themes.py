import io

import pytest
from pptx import Presentation

from app.core.slides import build_slides
from app.core.themes import THEMES, contrast, resolve_theme
from app.pptx_engine import render_pptx
from app.schema import ProjectPayload, SlideDesign
from tests.factory import image_url, payload, raw_payload

ACCENTS = [None, "#FFE100", "#111111", "#1F458F", "#F5B5C8"]


def design(theme, accent=None):
    return SlideDesign(theme=theme, accent=accent)


def heavy(theme):
    """Draf dengan isi panjang di setiap jenis slide."""
    data = raw_payload(slides={"theme": theme, "accent": None})
    long = "Kalimat uji ini sengaja dibuat cukup panjang supaya mengisi ruang di slide yang ada"
    data["identity"]["title"] = "Perancangan Sistem Pemantauan Jaringan Nirkabel " * 4
    data["chapters"][0]["sections"][0]["blocks"][0]["text"] = " ".join([f"{long}."] * 5)
    data["chapters"][0]["sections"][1]["blocks"][0]["items"] = [long] * 5
    data["chapters"][0]["sections"][2]["blocks"][0]["items"] = [long] * 4
    result = data["chapters"][2]["sections"][0]["blocks"]
    result[0]["text"] = f"{long} pada [#t1] ini. {long}. {long}."
    result[1]["rows"] = [[str(n), "x" * 60] for n in range(30)]
    result[2]["image"] = image_url(size=(300, 3000))
    return ProjectPayload.model_validate(data)


def test_there_are_seven_distinct_designs():
    assert len(THEMES) == 7
    looks = {
        (t.points, t.asset_side, str(t.content.title.box), str(t.cover.title.box))
        for t in THEMES.values()
    }
    assert len(looks) == 7


@pytest.mark.parametrize("theme", THEMES)
@pytest.mark.parametrize("accent", ACCENTS)
def test_text_stays_readable_with_any_accent(theme, accent):
    colors = resolve_theme(design(theme, accent)).colors
    assert contrast(colors.text, colors.background) >= 7
    assert contrast(colors.text, colors.surface) >= 7
    assert contrast(colors.title, colors.background) >= 4.5
    assert contrast(colors.accent, colors.background) >= 3
    assert contrast(colors.on_accent, colors.accent) >= 4.5
    assert contrast(colors.muted, colors.background) >= 4.5


@pytest.mark.parametrize("theme", THEMES)
def test_content_fits_in_every_design(theme):
    deck = Presentation(io.BytesIO(render_pptx(heavy(theme))))
    for slide in deck.slides:
        for shape in slide.shapes:
            assert shape.left >= 0 and shape.top >= 0, shape.name
            assert shape.left + shape.width <= deck.slide_width, shape.name
            assert shape.top + shape.height <= deck.slide_height, shape.name
        for shape in slide.placeholders:
            assert shape.text_frame.text.strip()


@pytest.mark.parametrize("theme", THEMES)
def test_design_never_changes_the_words(theme):
    def words(slides):
        return [(s.title, s.notes, [p.text for c in s.columns for p in c.points]) for s in slides]

    changed = payload(slides={"theme": theme, "accent": None})
    assert words(build_slides(changed)) == words(build_slides(payload()))


def test_accent_reaches_the_file():
    blue = render_pptx(payload(slides={"theme": "akademik", "accent": "#1F6B4F"}))
    master = Presentation(io.BytesIO(blue)).slide_master
    theme = next(r.target_part for r in master.part.rels.values() if r.reltype.endswith("/theme"))
    assert b'<a:accent1><a:srgbClr val="1F6B4F"/>' in theme.blob


def test_card_design_gives_each_point_its_own_box():
    slides = build_slides(payload(slides={"theme": "kartu", "accent": None}))
    points = next(s for s in slides if s.kind == "points")
    assert len(points.cards) == len(points.columns[0].points)
    for index, first in enumerate(points.cards):
        for second in points.cards[index + 1 :]:
            apart_x = first[0] + first[2] <= second[0] or second[0] + second[2] <= first[0]
            apart_y = first[1] + first[3] <= second[1] or second[1] + second[3] <= first[1]
            assert apart_x or apart_y


def test_design_without_choice_stays_the_same_as_before():
    data = raw_payload()
    data.pop("slides", None)
    assert ProjectPayload.model_validate(data).slides.theme == "akademik"
