"""Generator laporan Word."""

import io

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn

from app.core.document import prepare
from app.docx_engine.body import BodyWriter
from app.docx_engine.cover import add_cover
from app.docx_engine.oxml import add_field, element, insert_before
from app.docx_engine.styles import setup_page, setup_styles
from app.docx_engine.toc import add_toc
from app.schema import ProjectPayload


def new_section(document, page_format: str):
    section = document.add_section(WD_SECTION.NEW_PAGE)
    properties = section._sectPr
    for inherited in properties.findall(qn("w:pgNumType")):
        properties.remove(inherited)
    numbering = element("w:pgNumType", fmt=page_format, start="1")
    insert_before(properties, numbering, "cols", "vAlign", "titlePg", "docGrid")
    section.footer.is_linked_to_previous = False
    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    add_field(footer, "PAGE", "1")
    return section


def render_docx(payload: ProjectPayload) -> bytes:
    prepared = prepare(payload)
    document = Document()
    setup_page(document.sections[0], payload.format)
    setup_styles(document, payload.format)

    # Templat bawaan python-docx tidak mengisi atribut yang diwajibkan skema ini.
    document.settings.element.find(qn("w:zoom")).set(qn("w:percent"), "100")

    properties = document.core_properties
    properties.title = payload.identity.title
    properties.author = payload.identity.author
    properties.comments = ""
    properties.language = "id-ID"

    add_cover(document, prepared)
    new_section(document, "lowerRoman")
    add_toc(document, payload, bool(prepared.bibliography.entries))
    new_section(document, "decimal")
    BodyWriter(document, prepared).write()

    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()
