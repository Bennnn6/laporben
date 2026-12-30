"""Bagian dokumen dan letak nomor halaman."""

from docx.enum.section import WD_SECTION
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn

from app.docx_engine.oxml import add_field, element, insert_before


def add_page_number(container, align) -> None:
    paragraph = container.paragraphs[0]
    paragraph.alignment = align
    add_field(paragraph, "PAGE", "1")


class PageNumbers:
    """Nomor halaman di tengah bawah, atau di kanan atas.

    Pada pilihan kedua, halaman berjudul bab tetap memakai tengah bawah. Karena itu setiap bab
    dan halaman awal menjadi bagian (section) tersendiri.
    """

    def __init__(self, document, separate_openings: bool, top_right: bool = False):
        self.document = document
        self.separate = separate_openings
        self.top_right = top_right
        self.format = ""
        self.ready = False

    def start(self, page_format: str) -> None:
        """Mulai penomoran baru dari 1 dengan format romawi atau angka."""
        self.format = page_format
        self._add_section(restart=True)

    def open_part(self) -> None:
        """Halaman pembuka berikutnya. Bagian yang baru saja dimulai langsung dipakai."""
        if self.fresh:
            self.fresh = False
        elif self.separate:
            self._add_section(restart=False)

    def _add_section(self, restart: bool) -> None:
        section = self.document.add_section(WD_SECTION.NEW_PAGE)
        properties = section._sectPr
        for inherited in properties.findall(qn("w:pgNumType")):
            properties.remove(inherited)
        attributes = {"fmt": self.format} | ({"start": "1"} if restart else {})
        numbering = element("w:pgNumType", **attributes)
        insert_before(properties, numbering, "cols", "vAlign", "titlePg", "docGrid")
        self.fresh = restart
        if not self.ready:
            self._write_numbers(section)
            self.ready = True

    def _write_numbers(self, section) -> None:
        """Cukup sekali. Bagian sesudahnya mewarisi kepala dan kaki halaman ini."""
        if self.separate:
            section.different_first_page_header_footer = True
            section.header.is_linked_to_previous = False
            section.first_page_header.is_linked_to_previous = False
            section.first_page_footer.is_linked_to_previous = False
            add_page_number(section.header, WD_ALIGN_PARAGRAPH.RIGHT)
            add_page_number(section.first_page_footer, WD_ALIGN_PARAGRAPH.CENTER)
        section.footer.is_linked_to_previous = False
        if self.top_right and not self.separate:
            section.header.is_linked_to_previous = False
            add_page_number(section.header, WD_ALIGN_PARAGRAPH.RIGHT)
        elif not self.separate:
            add_page_number(section.footer, WD_ALIGN_PARAGRAPH.CENTER)
