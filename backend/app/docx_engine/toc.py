from docx.oxml.ns import qn

from app.core.numbering import roman
from app.core.runs import upper
from app.docx_engine.oxml import add_field, begin_field, element, end_field, insert_before
from app.schema import ProjectPayload

SETTINGS_AFTER_UPDATE = (
    "hdrShapeDefaults",
    "footnotePr",
    "endnotePr",
    "compat",
    "rsids",
    "themeFontLang",
    "clrSchemeMapping",
    "shapeDefaults",
    "decimalSymbol",
    "listSeparator",
)


def front_entries(payload: ProjectPayload) -> list[str]:
    front = payload.front_matter
    pages = [
        ("LEMBAR PENGESAHAN", front.approval),
        ("LEMBAR PERNYATAAN ORISINALITAS", front.originality),
        ("ABSTRAK", front.abstract.strip()),
        ("ABSTRACT", front.abstract_en.strip()),
        ("KATA PENGANTAR", front.preface.strip()),
    ]
    return [title for title, present in pages if present]


def toc_entries(payload: ProjectPayload, has_references: bool) -> list[tuple[int, str]]:
    plain = payload.format.chapter_style == "angka"
    entries = []
    for number, chapter in enumerate(payload.chapters, start=1):
        numbered = f"{number}. {chapter.title}"
        with_word = f"BAB {roman(number)} {upper(chapter.title)}"
        entries.append((1, numbered if plain else with_word))
        titled = [section for section in chapter.sections if section.title]
        entries += [(2, f"{number}.{i}\t{s.title}") for i, s in enumerate(titled, start=1)]
    if has_references:
        entries.append((1, "Daftar Pustaka" if plain else "DAFTAR PUSTAKA"))
    return entries


def add_toc(document, payload: ProjectPayload, has_references: bool) -> None:
    """Daftar isi berupa field. Judulnya sudah terisi, nomor halaman dihitung Word."""
    rows = [(1, title, "") for title in front_entries(payload)]
    rows += [
        (level, text, f"PAGEREF _Toc{index:06d} \\h")
        for index, (level, text) in enumerate(toc_entries(payload, has_references), start=1)
    ]
    paragraph = None
    for index, (level, text, page) in enumerate(rows):
        paragraph = document.add_paragraph(style=f"toc {level}")
        if index == 0:
            begin_field(paragraph, 'TOC \\o "1-2" \\h \\z \\u')
        paragraph.add_run(f"{text}\t")
        if page:
            add_field(paragraph, page, dirty=True)
    end_field(paragraph)

    settings = document.settings.element
    if settings.find(qn("w:updateFields")) is None:
        insert_before(settings, element("w:updateFields", val="true"), *SETTINGS_AFTER_UPDATE)
