from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Cm, Pt

from app.core.document import PreparedDocument
from app.core.formula import parse_formula
from app.core.numbering import chapter_heading, number_chapters, number_sections, references_title
from app.core.runs import is_numeric_column
from app.docx_engine.oxml import (
    ListNumbering,
    add_bookmark,
    add_field,
    add_formula,
    element,
    insert_before,
)
from app.docx_engine.styles import text_width
from app.schema import Chapter, Equation, Figure, ListBlock, Paragraph, Table

MAX_IMAGE_HEIGHT = 12.0
MIN_IMAGE_DPI = 110
WIDE_TABLE = 7


def add_runs(paragraph, runs) -> None:
    for run in runs:
        added = paragraph.add_run(run.text)
        if run.italic:
            added.italic = True


def source_line(source: str) -> str:
    return source if source.lower().startswith("sumber") else f"Sumber: {source}"


class BodyWriter:
    def __init__(self, document, prepared: PreparedDocument, open_part=lambda: None):
        self.document = document
        self.prepared = prepared
        self.lists = ListNumbering(document)
        self.width = text_width(prepared.payload.format)
        self.bookmarks = 0
        self.marks: dict[str, str] = {}
        """Bookmark tiap bab, subbab, dan daftar pustaka menurut kuncinya."""
        self.captions = 0
        self.numbered_headings = prepared.payload.format.chapter_style == "angka"
        self.open_part = open_part
        """Dipanggil sebelum tiap bab, supaya pedoman tertentu bisa memulai bagian baru."""

    def write(self) -> None:
        chapters = number_chapters(self.prepared.payload)
        for number, chapter in chapters:
            if not number.isalpha():
                self.chapter(number, chapter)
        self.references()
        for number, chapter in chapters:
            if number.isalpha():
                self.chapter(number, chapter)

    def chapter(self, number: str, chapter: Chapter) -> None:
        self.open_part()
        heading = self.document.add_paragraph(style="Heading 1")
        label, title = chapter_heading(self.prepared.payload.format, number, chapter.title)
        if self.numbered_headings:
            heading.add_run(f"{label}{' ' if number.isalpha() else chr(9)}{title}")
        else:
            heading.add_run(label).add_break()
            heading.add_run(title)
        self.bookmark(heading, chapter.id)
        numbers = number_sections(chapter, number)
        for section in chapter.sections:
            if section.id in numbers:
                level, position = numbers[section.id]
                heading = self.document.add_paragraph(style=f"Heading {level}")
                heading.add_run(f"{position}\t{section.title}")
                self.bookmark(heading, section.id)
            for block in section.blocks:
                self.block(block)

    def bookmark(self, paragraph, key: str) -> None:
        self.bookmarks += 1
        self.marks[key] = f"_Toc{self.bookmarks:06d}"
        add_bookmark(paragraph, self.marks[key], self.bookmarks)

    def block(self, block) -> None:
        if isinstance(block, Paragraph):
            for text in filter(str.strip, block.text.splitlines()):
                paragraph = self.document.add_paragraph(style="Body Text")
                add_runs(paragraph, self.prepared.runs(text.strip()))
                # Kalimat yang menyambung rumus, misalnya "dengan P daya pancar".
                if text.strip()[0].islower():
                    paragraph.paragraph_format.first_line_indent = 0
        elif isinstance(block, ListBlock):
            paragraphs = []
            for item in filter(str.strip, block.items):
                paragraph = self.document.add_paragraph(style="List Paragraph")
                add_runs(paragraph, self.prepared.runs(item.strip()))
                paragraphs.append(paragraph)
            if paragraphs:
                self.lists.apply(paragraphs, block.ordered)
        elif isinstance(block, Figure):
            self.figure(block)
        elif isinstance(block, Equation):
            self.equation(block)
        else:
            self.table(block)

    @staticmethod
    def number(paragraph, label) -> None:
        """Nomor bab, lalu urutan yang dihitung Word dan mulai lagi di tiap bab."""
        paragraph.add_run(f"{label.chapter}.")
        restart = " \\r 1" if label.index == 1 else ""
        add_field(paragraph, f"SEQ {label.kind} \\* ARABIC{restart}", str(label.index))

    def equation(self, block: Equation) -> None:
        if not block.text:
            return
        paragraph = self.document.add_paragraph(style="Rumus")
        paragraph.add_run("\t")
        add_formula(paragraph, parse_formula(block.text))
        if block.numbered:
            paragraph.add_run("\t(")
            self.number(paragraph, self.prepared.labels[block.id])
            paragraph.add_run(")")

    def source(self, block: Figure | Table) -> bool:
        """Baris sumber di bawah tabel atau gambar."""
        if not block.source:
            return False
        paragraph = self.document.add_paragraph(style="Sumber")
        if isinstance(block, Figure):
            paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
        add_runs(paragraph, self.prepared.runs(source_line(block.source)))
        return True

    def caption(self, block, *, above: bool) -> None:
        label = self.prepared.labels[block.id]
        paragraph = self.document.add_paragraph(style="Caption")
        paragraph.add_run(f"{label.kind} ")
        self.number(paragraph, label)
        for run in paragraph.runs:
            run.bold = True
        if block.caption:
            paragraph.add_run(" ")
            add_runs(paragraph, self.prepared.runs(block.caption))
        payload = self.prepared.payload
        if payload.format.guideline == "telkom" and not payload.is_coursework():
            for run in paragraph.runs:
                run.bold = True
        self.captions += 1
        add_bookmark(paragraph, f"_Cap{block.id}", 10_000 + self.captions)
        if above:
            paragraph.paragraph_format.keep_with_next = True
            paragraph.paragraph_format.space_before = Pt(12)
            paragraph.paragraph_format.space_after = Pt(6)

    def figure(self, block: Figure) -> None:
        paragraph = self.document.add_paragraph()
        layout = paragraph.paragraph_format
        layout.alignment = WD_ALIGN_PARAGRAPH.CENTER
        layout.keep_with_next = True
        layout.space_before = Pt(12)
        layout.line_spacing = 1.0
        image = self.prepared.images.get(block.id)
        if image:
            natural = image.width / MIN_IMAGE_DPI * 2.54
            width, _ = image.fit(min(self.width, natural), MAX_IMAGE_HEIGHT)
            picture = paragraph.add_run().add_picture(image.stream(), width=Cm(width))
            picture._inline.docPr.set("descr", self.prepared.plain(block.caption))
        else:
            paragraph.add_run("[Gambar belum diunggah]").italic = True
        self.caption(block, above=False)
        self.source(block)

    def table(self, block: Table) -> None:
        self.caption(block, above=True)
        if not block.headers:
            self.document.add_paragraph("[Tabel belum diisi]")
            return
        rows = [block.headers, *block.rows]
        table = self.document.add_table(len(rows), len(block.headers), style="Table Grid")
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        widths = self.column_widths(rows)
        numeric = [
            is_numeric_column([row[c] for row in block.rows]) for c in range(len(block.headers))
        ]
        for column, width in zip(table.columns, widths, strict=True):
            column.width = Cm(width)
        for r, (row, values) in enumerate(zip(table.rows, rows, strict=True)):
            properties = row._tr.get_or_add_trPr()
            properties.append(element("w:cantSplit"))
            if r == 0:
                properties.append(element("w:tblHeader"))
            for c, (cell, value) in enumerate(zip(row.cells, values, strict=True)):
                cell.width = Cm(widths[c])
                cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
                paragraph = cell.paragraphs[0]
                paragraph.style = "Isi Tabel"
                add_runs(paragraph, self.prepared.runs(value))
                if r == 0:
                    shade = element("w:shd", val="clear", color="auto", fill="D0CECE")
                    insert_before(cell._tc.get_or_add_tcPr(), shade, "vAlign")
                    for run in paragraph.runs:
                        run.bold = True
                if len(values) > WIDE_TABLE:
                    for run in paragraph.runs:
                        run.font.size = Pt(8)
                if r == 0 or numeric[c]:
                    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
        if self.source(block):
            return
        spacer = self.document.add_paragraph()
        spacer.paragraph_format.line_spacing = Pt(10)

    def column_widths(self, rows: list[list[str]]) -> list[float]:
        """Bagi lebar menurut isi terpanjang, dengan batas wajar per kolom."""
        longest = [max(len(row[c]) for row in rows) for c in range(len(rows[0]))]
        wanted = [min(8.0, max(1.6, n * 0.2 + 0.7)) for n in longest]
        total = sum(wanted)
        scale = self.width / total if total > self.width else 1
        return [width * scale for width in wanted]

    def references(self) -> None:
        entries = self.prepared.bibliography.entries
        if not entries:
            return
        self.open_part()
        title = "\t".join(filter(None, references_title(self.prepared.payload)))
        heading = self.document.add_paragraph(title, style="Heading 1")
        self.bookmark(heading, "pustaka")
        numbered = self.prepared.payload.format.citation_style == "ieee"
        for entry in entries:
            paragraph = self.document.add_paragraph(style="Pustaka")
            if numbered:
                paragraph.add_run(f"{self.prepared.bibliography.cite(entry.key)}\t")
            add_runs(paragraph, entry.runs)
