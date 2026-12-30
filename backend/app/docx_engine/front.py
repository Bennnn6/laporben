"""Halaman awal: pengesahan, abstrak, kata pengantar, dan daftar gambar atau tabel."""

from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Cm, Pt

from app.core.document import PreparedDocument
from app.core.runs import upper
from app.docx_engine.oxml import add_field, begin_field, end_field
from app.docx_engine.styles import text_width
from app.schema import Figure, Table

BLANK_LINE = "(...............................)"


class FrontWriter:
    def __init__(self, document, prepared: PreparedDocument, pages):
        self.document = document
        self.prepared = prepared
        self.payload = prepared.payload
        self.front = prepared.payload.front_matter
        self.pages = pages
        self.first = True

    def title(self, text: str, style: str) -> None:
        self.pages.open_part()
        paragraph = self.document.add_paragraph(text, style=style)
        # Pedoman umum memakai satu bagian, jadi pindah halamannya ditulis di judul.
        paragraph.paragraph_format.page_break_before = not (self.first or self.pages.separate)
        self.first = False

    def center(self, text: str, *, size=12, bold=False, before=0) -> None:
        if not text:
            return
        paragraph = self.document.add_paragraph(style="Sampul")
        run = paragraph.add_run(text)
        run.font.size, run.font.bold = Pt(size), bold
        paragraph.paragraph_format.space_before = Pt(before)

    def approval(self) -> None:
        identity = self.payload.identity
        internship = identity.doc_type == "magang"
        self.title("LEMBAR PENGESAHAN", "Judul Awal")
        self.center(upper(identity.title), size=14, bold=True, before=6)
        if internship:
            self.center(identity.course.upper(), bold=True, before=18)
            self.center(f"Periode {identity.period}" if identity.period else "", before=6)
        self.center("Oleh:", before=30)
        self.center(identity.author, bold=True, before=6)
        self.center(f"NIM {identity.student_id}" if identity.student_id else "", bold=True)
        self.center("Mengetahui,", before=42)

        signers = [
            (
                "Pembimbing Akademik" if internship else "Dosen Pengampu",
                identity.supervisor,
                identity.supervisor_id,
            )
        ]
        if internship:
            signers.append(
                ("Pembimbing Lapangan", identity.field_supervisor, identity.field_supervisor_id)
            )
        table = self.document.add_table(1, len(signers))
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        width = Cm(text_width(self.payload.format) / 2)
        for cell, (role, name, number) in zip(table.rows[0].cells, signers, strict=True):
            cell.width = width
            lines = [role, "", "", "", "", name or BLANK_LINE, f"NIP {number}" if number else "NIP"]
            for index, line in enumerate(lines):
                paragraph = cell.paragraphs[0] if index == 0 else cell.add_paragraph()
                paragraph.style = "Sampul"
                run = paragraph.add_run(line)
                run.bold = run.underline = index == 5 and bool(name)
        if internship:
            self.center("Tanda tangan dan stempel perusahaan", before=48)

    def prose(self, title: str, text: str) -> None:
        self.title(title, "Judul Awal")
        for line in filter(str.strip, text.splitlines()):
            paragraph = self.document.add_paragraph(style="Body Text")
            for run in self.prepared.runs(line.strip()):
                added = paragraph.add_run(run.text)
                added.italic = run.italic or None

    def signature(self) -> None:
        """Penutup kata pengantar."""
        for index, line in enumerate(("Penulis", self.payload.identity.author)):
            paragraph = self.document.add_paragraph(line)
            paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
            paragraph.paragraph_format.space_before = Pt(24 if index == 0 else 42)

    def listing(self, title: str, kind: str, block_type) -> None:
        blocks = [
            block
            for chapter in self.payload.chapters
            for section in chapter.sections
            for block in section.blocks
            if isinstance(block, block_type)
        ]
        if not blocks:
            return
        self.title(title, "Judul Daftar")
        paragraph = None
        for index, block in enumerate(blocks):
            paragraph = self.document.add_paragraph(style="table of figures")
            if index == 0:
                begin_field(paragraph, f'TOC \\h \\z \\c "{kind}"')
            paragraph.add_run(f"{self.prepared.caption(block.id, block.caption)}\t")
            add_field(paragraph, f"PAGEREF _Cap{block.id} \\h", dirty=True)
        end_field(paragraph)

    def write(self, add_contents) -> None:
        if self.front.approval:
            self.approval()
        if self.front.abstract.strip():
            self.prose("ABSTRAK", self.front.abstract)
        if self.front.preface.strip():
            self.prose("KATA PENGANTAR", self.front.preface)
            self.signature()
        self.title("DAFTAR ISI", "Judul Daftar")
        add_contents()
        if self.front.list_of_figures:
            self.listing("DAFTAR GAMBAR", "Gambar", Figure)
        if self.front.list_of_tables:
            self.listing("DAFTAR TABEL", "Tabel", Table)
