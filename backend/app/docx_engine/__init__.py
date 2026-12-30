"""Generator laporan Word."""

import io

from docx import Document
from docx.oxml.ns import qn

from app.core.document import prepare
from app.core.runs import unmark
from app.docx_engine.body import BodyWriter
from app.docx_engine.cover import add_cover
from app.docx_engine.front import FrontWriter
from app.docx_engine.numbering import PageNumbers
from app.docx_engine.styles import setup_page, setup_styles
from app.docx_engine.toc import add_toc
from app.schema import ProjectPayload


def render_docx(payload: ProjectPayload) -> bytes:
    prepared = prepare(payload)
    document = Document()
    setup_page(document.sections[0], payload.format)
    setup_styles(document, payload.format, payload.is_coursework())

    # Templat bawaan python-docx tidak mengisi atribut yang diwajibkan skema ini.
    document.settings.element.find(qn("w:zoom")).set(qn("w:percent"), "100")

    properties = document.core_properties
    properties.title = unmark(payload.identity.title)
    properties.author = payload.identity.author
    properties.comments = ""
    properties.language = "id-ID"

    # Nomor di kanan atas pindah ke tengah bawah pada halaman judul bab.
    top_right = payload.format.page_number == "kanan_atas"
    separate = top_right and payload.format.chapter_style != "angka"
    pages = PageNumbers(
        document, separate_openings=separate, top_right=top_right, picture=prepared.footer
    )
    has_references = bool(prepared.bibliography.entries)
    add_cover(document, prepared)
    pages.start("lowerRoman")
    FrontWriter(document, prepared, pages).write(lambda: add_toc(document, payload, has_references))
    pages.start("decimal")
    BodyWriter(document, prepared, pages.open_part).write()

    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()
