from docx.oxml.ns import qn

from app.core.numbering import chapter_heading, number_chapters, number_sections, references_title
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
        ("LEMBAR PENGESAHAN", front.approval and not payload.identity.is_capstone_document()),
        ("LEMBAR PENGESAHAN DOKUMEN", front.approval and payload.identity.is_capstone_document()),
        ("LEMBAR PERNYATAAN ORISINALITAS", front.originality),
        ("ABSTRAK", front.abstract.strip()),
        ("ABSTRACT", front.abstract_en.strip()),
        ("KATA PENGANTAR", front.preface.strip()),
        ("UCAPAN TERIMA KASIH", front.thanks.strip()),
    ]
    return [title for title, present in pages if present]


def toc_entries(payload: ProjectPayload, has_references: bool) -> list[tuple[int, str]]:
    entries = []
    chapters = number_chapters(payload)
    appendices = [number for number, _ in chapters if number.isalpha()]
    references = (1, " ".join(filter(None, references_title(payload))))
    for number, chapter in chapters:
        if has_references and number == next(iter(appendices), None):
            entries.append(references)
        entries.append((1, " ".join(chapter_heading(payload.format, number, chapter.title))))
        numbers = number_sections(chapter, number)
        entries += [
            (numbers[s.id][0], f"{numbers[s.id][1]}\t{s.title}")
            for s in chapter.sections
            if s.id in numbers
        ]
    if has_references and not appendices:
        entries.append(references)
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
            begin_field(paragraph, 'TOC \\o "1-3" \\h \\z \\u')
        paragraph.add_run(f"{text}\t")
        if page:
            add_field(paragraph, page, dirty=True)
    end_field(paragraph)

    settings = document.settings.element
    if settings.find(qn("w:updateFields")) is None:
        insert_before(settings, element("w:updateFields", val="true"), *SETTINGS_AFTER_UPDATE)
