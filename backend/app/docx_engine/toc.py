from docx.oxml.ns import qn

from app.core.numbering import roman
from app.core.runs import upper
from app.docx_engine.oxml import add_field, begin_field, element, end_field, insert_before
from app.schema import ProjectPayload


def toc_entries(payload: ProjectPayload, has_references: bool) -> list[tuple[int, str]]:
    entries = []
    for number, chapter in enumerate(payload.chapters, start=1):
        entries.append((1, f"BAB {roman(number)} {upper(chapter.title)}"))
        titled = [section for section in chapter.sections if section.title]
        entries += [(2, f"{number}.{i}\t{s.title}") for i, s in enumerate(titled, start=1)]
    if has_references:
        entries.append((1, "DAFTAR PUSTAKA"))
    return entries


def add_toc(document, payload: ProjectPayload, has_references: bool) -> None:
    """Daftar isi berupa field. Judulnya sudah terisi, nomor halaman dihitung Word."""
    document.add_paragraph("DAFTAR ISI", style="Judul Tanpa Nomor")
    paragraph = None
    for index, (level, text) in enumerate(toc_entries(payload, has_references), start=1):
        paragraph = document.add_paragraph(style=f"toc {level}")
        if index == 1:
            begin_field(paragraph, 'TOC \\o "1-2" \\h \\z')
        paragraph.add_run(f"{text}\t")
        add_field(paragraph, f"PAGEREF _Toc{index:06d} \\h", dirty=True)
    end_field(paragraph)

    settings = document.settings.element
    if settings.find(qn("w:updateFields")) is None:
        update = element("w:updateFields", val="true")
        insert_before(
            settings,
            update,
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
