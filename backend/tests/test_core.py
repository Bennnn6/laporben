import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.core.citations import Bibliography
from app.core.images import InvalidImage, load_image
from app.core.inline import parse_inline, plain_text
from app.core.numbering import number_assets, roman
from app.core.points import pick_points, shorten, split_sentences
from app.core.runs import upper
from app.schema import Section
from tests.factory import BOOK, JOURNAL, image_url, paragraph, payload, raw_payload, section


def bibliography(style="ieee", texts=("[@andi] lalu [@rappaport]",)):
    return Bibliography(payload().references, style, texts)


def text_of(runs):
    return "".join(run.text for run in runs)


# Skema


def test_duplicate_ids_are_rejected():
    data = raw_payload()
    data["chapters"][0]["sections"][0]["blocks"].append(paragraph("t1", "Kembar"))
    with pytest.raises(ValidationError, match="t1"):
        type(payload()).model_validate(data)


def test_short_table_rows_are_padded_to_header_width():
    data = raw_payload()
    data["chapters"][2]["sections"][0]["blocks"][1]["rows"] = [["1"], ["2", "3", "4"]]
    table = type(payload()).model_validate(data).chapters[2].sections[0].blocks[1]
    assert table.headers == ["Jarak (m)", "RSSI (dBm)", ""]
    assert table.rows == [["1", "", ""], ["2", "3", "4"]]


# Penomoran


@pytest.mark.parametrize(("number", "expected"), [(1, "I"), (4, "IV"), (5, "V"), (9, "IX")])
def test_roman(number, expected):
    assert roman(number) == expected


def test_assets_are_numbered_per_chapter_and_per_kind():
    labels = number_assets(payload())
    assert labels["t1"].text == "Tabel 3.1"
    assert labels["f1"].text == "Gambar 3.1"


# Sitasi


def test_ieee_numbers_follow_first_mention():
    bib = bibliography(texts=["Lihat [@rappaport].", "Juga [@andi] dan [@rappaport]."])
    assert bib.cite("rappaport") == "[1]"
    assert bib.cite("andi") == "[2]"
    assert [entry.key for entry in bib.entries] == ["rappaport", "andi"]


def test_ieee_journal_entry():
    entry = text_of(bibliography().entries[0].runs)
    assert entry == (
        "A. Wijaya and B. Santoso, “Analisis redaman dalam ruangan,” "
        "Jurnal Contoh, vol. 5, no. 2, pp. 10–18, 2021."
    )


def test_ieee_book_entry_has_edition():
    entry = text_of(bibliography().entries[1].runs)
    assert entry == (
        "T. S. Rappaport, Wireless Communications: Principles and Practice, 2nd ed. "
        "Prentice Hall, 2002."
    )


def test_apa_is_sorted_by_author_and_uses_author_year():
    bib = bibliography("apa", texts=["[@rappaport] [@andi]"])
    assert [entry.key for entry in bib.entries] == ["rappaport", "andi"]
    assert bib.cite("andi") == "(Wijaya & Santoso, 2021)"
    assert text_of(bib.entries[1].runs) == (
        "Wijaya, A., & Santoso, B. (2021). Analisis redaman dalam ruangan. "
        "Jurnal Contoh, 5(2), 10–18."
    )


def test_apa_same_author_and_year_get_letters():
    twin = {**JOURNAL, "key": "andi2", "title": "Zona mati sinyal"}
    refs = payload(references=[twin, JOURNAL, BOOK]).references
    bib = Bibliography(refs, "apa", ["[@andi] [@andi2] [@rappaport]"])
    assert bib.cite("andi") == "(Wijaya & Santoso, 2021a)"
    assert bib.cite("andi2") == "(Wijaya & Santoso, 2021b)"


def test_uncited_reference_is_listed_last():
    bib = bibliography(texts=["[@rappaport]"])
    assert [entry.key for entry in bib.entries] == ["rappaport", "andi"]


# Teks


def test_inline_resolves_markers_and_italics():
    labels = number_assets(payload())
    runs = parse_inline("Nilai *path loss* di [#t1] naik [@andi].", labels, bibliography())
    assert text_of(runs) == "Nilai path loss di Tabel 3.1 naik [1]."
    assert [run.text for run in runs if run.italic] == ["path loss"]


def test_marker_to_deleted_item_disappears_cleanly():
    runs = parse_inline("Naik [@hilang]. Lihat [#hilang].", {}, bibliography())
    assert text_of(runs) == "Naik. Lihat."


def test_plain_multiplication_is_not_italic():
    assert plain_text("Luas 3 * 4 * 5 meter", {}, bibliography()) == "Luas 3 * 4 * 5 meter"


# Pemecah poin


def test_abbreviations_and_decimals_do_not_split_sentences():
    text = "Menurut Andi dkk. nilainya 2.4 GHz. Dr. Sari setuju. Selesai"
    assert split_sentences(text) == [
        "Menurut Andi dkk. nilainya 2.4 GHz.",
        "Dr. Sari setuju.",
        "Selesai",
    ]


def test_shorten_drops_connective_and_final_period():
    assert shorten("Oleh karena itu, sinyal perlu diukur.") == "Sinyal perlu diukur"
    assert shorten("Namun, sinyal melemah.") == "Sinyal melemah"


def test_shorten_cuts_at_reason_clause():
    text = (
        "Pengukuran dilakukan pada lima titik berbeda di dalam laboratorium lantai dua, "
        "sehingga pengaruh dinding dan perabot terhadap daya terima dapat diamati dengan jelas"
    )
    assert shorten(text) == (
        "Pengukuran dilakukan pada lima titik berbeda di dalam laboratorium lantai dua"
    )


def test_shorten_never_hides_a_condition():
    text = (
        "Perangkat ini bekerja stabil pada seluruh titik ukur di laboratorium lantai dua gedung, "
        "kecuali pada titik kelima yang terhalang dua lapis dinding beton bertulang tebal"
    )
    result = shorten(text)
    assert "kecuali" in result


def test_shorten_marks_a_hard_cut():
    result = shorten("kata " * 80)
    assert len(result) <= 161
    assert result.endswith("…")


def test_pick_points_limits_and_keeps_order():
    text = " ".join(f"Kalimat nomor {i} berisi hasil." for i in range(12))
    sec = Section.model_validate(section("x", "X", paragraph("p", text)))
    points = pick_points(sec, {}, bibliography(), limit=5)
    assert len(points) == 5
    order = [point.sentence for point in points]
    assert order == sorted(order)


def test_pick_points_uses_manual_points_when_given():
    sec = Section.model_validate(
        section("x", "X", paragraph("p", "Panjang."), slide_points=["Satu", " ", "Dua"])
    )
    assert [p.text for p in pick_points(sec, {}, bibliography())] == ["Satu", "Dua"]


# Gambar


def test_transparent_image_gets_white_background():
    image = load_image(image_url(mode="RGBA", color=(0, 0, 0, 0)))
    assert image.open().convert("RGB").getpixel((5, 5)) == (255, 255, 255)


def test_large_image_is_reduced_proportionally():
    image = load_image(image_url(size=(4000, 1000)))
    assert (image.width, image.height) == (1800, 450)


def test_exif_rotation_is_applied():
    from PIL import Image

    exif = Image.Exif()
    exif[0x0112] = 6
    image = load_image(image_url(size=(300, 100), fmt="JPEG", exif=exif))
    assert (image.width, image.height) == (100, 300)


@pytest.mark.parametrize("bad", ["data:image/png;base64,AAAA", "halo", "data:text/html;base64,AA"])
def test_broken_image_is_rejected(bad):
    with pytest.raises(InvalidImage):
        load_image(bad)


# Huruf besar


def test_uppercase_keeps_units_and_mixed_case_terms():
    assert upper("Sinyal WiFi 2,4 GHz pada -60 dBm") == "SINYAL WIFI 2,4 GHz PADA -60 dBm"


def test_sentence_splitter_matches_the_shared_cases():
    """Kasus yang sama dipakai oleh frontend/lib/text.test.ts."""
    path = Path(__file__).parents[2] / "frontend" / "lib" / "sentences.cases.json"
    for case in json.loads(path.read_text(encoding="utf-8")):
        assert split_sentences(case["text"]) == case["sentences"]
