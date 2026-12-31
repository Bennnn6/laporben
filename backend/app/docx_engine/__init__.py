"""Generator laporan Word."""

import io
from dataclasses import dataclass

from docx import Document
from docx.document import Document as DocxDocument
from docx.oxml.ns import qn

from app.core.document import PreparedDocument, prepare, prepare_preview
from app.core.runs import unmark
from app.docx_engine.body import BodyWriter
from app.docx_engine.cover import add_cover
from app.docx_engine.front import FrontWriter
from app.docx_engine.numbering import PageNumbers
from app.docx_engine.pagination import Pages, Paginator, fill_page_numbers
from app.docx_engine.styles import setup_page, setup_styles
from app.docx_engine.toc import add_toc
from app.schema import ProjectPayload


@dataclass(frozen=True)
class PageNumbering:
    """Nomor halaman untuk pratinjau, dengan kunci yang dipakai kertas di editor."""

    starts: dict[str, str]
    """Nomor halaman tempat judul, subbab, gambar, atau tabel berada."""
    sheets: dict[str, str]
    """Nomor halaman satu lembar pratinjau, misalnya "3" atau "3-5"."""


def compose(prepared: PreparedDocument) -> tuple[DocxDocument, PageNumbering]:
    payload = prepared.payload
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
    front = FrontWriter(document, prepared, pages)
    front.write(lambda titles: add_toc(document, payload, has_references, titles))
    pages.start("decimal")
    body = BodyWriter(document, prepared, pages.open_part)
    body.write()

    found = Paginator(document, payload.format.font).run()
    fill_page_numbers(document, found)
    return document, number_sheets(payload, front, body, found)


def number_sheets(
    payload: ProjectPayload, front: FrontWriter, body: BodyWriter, found: Pages
) -> PageNumbering:
    marks = {key: mark for key, _, mark in front.sheets} | body.marks
    marks |= {id_: f"_Cap{id_}" for id_ in front.prepared.labels}
    places = {key: found.marks[mark] for key, mark in marks.items() if mark in found.marks}

    opened = [(places[key], key) for key, _, _ in front.sheets]
    if payload.format.chapter_style == "angka":
        # Semua bab bersambung di satu bagian terakhir.
        opened.append((found.starts[-1][0], "naskah"))
    else:
        parts = [*(chapter.id for chapter in payload.chapters), "pustaka"]
        opened += sorted((places[key], key) for key in parts if key in places)
    ends = [page - 1 for page, _ in opened[1:]] + [found.total] * bool(opened)
    sheets = {}
    for (first, key), last in zip(opened, ends, strict=True):
        labels = dict.fromkeys([found.label(first), found.label(max(first, last))])
        sheets[key] = "-".join(labels)
    return PageNumbering({key: found.label(page) for key, page in places.items()}, sheets)


def preview_pages(payload: ProjectPayload) -> PageNumbering:
    return compose(prepare_preview(payload))[1]


def render_docx(payload: ProjectPayload) -> bytes:
    document, _ = compose(prepare(payload))
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()
