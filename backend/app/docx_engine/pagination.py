"""Perkiraan nomor halaman dokumen Word yang sudah disusun.

Word baru menghitung nomor daftar isi setelah field diperbarui. Google Docs, WPS, dan pembaca di HP
sering tidak melakukannya, jadi nomornya diisi di sini lebih dulu. Halamannya dihitung dari gaya,
lebar huruf, gambar, dan tabel di dokumen itu sendiri. Word tetap memperbaruinya saat file dibuka.
"""

import re
from dataclasses import dataclass, field

from docx.enum.text import WD_LINE_SPACING, WD_TAB_ALIGNMENT
from docx.oxml.ns import qn
from docx.table import Table
from docx.text.paragraph import Paragraph

from app.core.metrics import LINE_HEIGHT, text_width
from app.core.numbering import roman
from app.docx_engine.oxml import element

EMU = 12_700
"""Satuan ukuran Word per pt."""
CELL_PADDING = 10.8
DEFAULT_TAB = 36.0
FRACTION_LINES = 1.9
WORDS = re.compile(r"\n|\t| +|[^\s-]*-+|[^\s-]+|\s")
PAGE_FIELDS = re.compile(r"\s*(?:PAGEREF (\S+)|(NUMPAGES))")


@dataclass
class Shape:
    """Hasil akhir gaya dan pengaturan langsung sebuah paragraf, dalam pt."""

    before: float = 0
    after: float = 0
    left: float = 0
    right: float = 0
    first: float = 0
    spacing: float = 1
    exact: float | None = None
    keep: bool = False
    page_break: bool = False
    size: float = 12
    bold: bool = False
    tabs: list[tuple[float, bool]] = field(default_factory=list)
    """Letak tab, dan apakah tab itu rata kiri."""

    def apply(self, layout, font=None) -> None:
        for name, source in (
            ("before", layout.space_before),
            ("after", layout.space_after),
            ("left", layout.left_indent),
            ("right", layout.right_indent),
            ("first", layout.first_line_indent),
        ):
            if source is not None:
                setattr(self, name, source / EMU)
        if layout.line_spacing is not None:
            if layout.line_spacing_rule in (WD_LINE_SPACING.EXACTLY, WD_LINE_SPACING.AT_LEAST):
                self.exact = layout.line_spacing / EMU
            else:
                self.spacing, self.exact = layout.line_spacing, None
        if layout.keep_with_next is not None:
            self.keep = layout.keep_with_next
        if layout.page_break_before is not None:
            self.page_break = layout.page_break_before
        self.tabs = self.tabs + [
            (stop.position / EMU, stop.alignment == WD_TAB_ALIGNMENT.LEFT)
            for stop in layout.tab_stops
        ]
        if font is not None:
            self.size = font.size.pt if font.size is not None else self.size
            self.bold = font.bold if font.bold is not None else self.bold


@dataclass
class Block:
    """Paragraf atau baris tabel yang siap diletakkan di halaman."""

    lines: int
    line: float
    before: float = 0
    after: float = 0
    keep: bool = False
    page_break: bool = False
    marks: tuple[str, ...] = ()
    header: float = 0
    """Tinggi kepala tabel yang diulang kalau baris ini pindah halaman."""

    @property
    def height(self) -> float:
        return self.lines * self.line


@dataclass
class Pages:
    marks: dict[str, int]
    """Halaman fisik tiap bookmark, dari 1."""
    starts: list[tuple[int, int, str]]
    """Halaman fisik pertama, nomor pertama, dan bentuk angka tiap bagian."""
    total: int

    def label(self, page: int) -> str:
        first, number, shape = [start for start in self.starts if start[0] <= page][-1]
        number += page - first
        return roman(number).lower() if shape == "lowerRoman" else str(number)


class Paginator:
    def __init__(self, document, font: str):
        self.document = document
        self.font = font
        self.shapes: dict[str, Shape] = {}
        self.page = 1
        self.y = 0.0
        self.after = 0.0
        self.fresh = True
        """Halaman baru karena ganti bagian atau ganti halaman, jadi jarak atas tetap dipakai."""
        self.marks: dict[str, int] = {}

    def shape(self, paragraph: Paragraph) -> Shape:
        style = paragraph.style
        base = self.shapes.get(style.style_id)
        if base is None:
            chain = [style]
            while chain[-1].base_style is not None:
                chain.append(chain[-1].base_style)
            base = Shape()
            for part in reversed(chain):
                base.apply(part.paragraph_format, part.font)
            self.shapes[style.style_id] = base
        properties = paragraph._p.pPr
        if properties is None or all(child.tag == qn("w:pStyle") for child in properties):
            return base
        shape = Shape(**vars(base))
        if properties.numPr is not None:
            # Jorokan daftar di ListNumbering: nomornya berada di luar teks.
            shape.left, shape.first = 28.35, 0
        shape.apply(paragraph.paragraph_format)
        return shape

    def lines(self, paragraph: Paragraph, shape: Shape, width: float) -> tuple[int, float]:
        """Banyak baris, dan ukuran huruf terbesar di paragraf ini."""
        end = width - shape.right
        x = shape.left + shape.first
        count, largest, gap = 1, 0.0, 0.0
        for run in paragraph.runs:
            text = run.text
            if not text:
                continue
            size = run.font.size.pt if run.font.size is not None else shape.size
            bold = shape.bold if run.bold is None else run.bold
            largest = max(largest, size)
            for word in WORDS.findall(text):
                if word == "\n":
                    count, x, gap = count + 1, shape.left, 0.0
                elif word == "\t":
                    x, gap = self.next_tab(x + gap, shape), 0.0
                elif word.isspace():
                    gap += text_width(word, self.font, size, bold, bool(run.italic))
                else:
                    length = text_width(word, self.font, size, bold, bool(run.italic))
                    if x + gap + length > end + 0.05 and x > shape.left:
                        count, x, gap = count + 1, shape.left, 0.0
                    x += gap + length
                    gap = 0.0
                    while x > end + 0.05 and end > shape.left:
                        # Kata yang lebih panjang dari barisnya dipotong.
                        count, x = count + 1, x - (end - shape.left)
        return count, largest or shape.size

    @staticmethod
    def next_tab(x: float, shape: Shape) -> float:
        stops = sorted([*shape.tabs, *([(shape.left, True)] if shape.first < 0 else [])])
        for position, is_left in stops:
            if position > x + 0.05:
                return position if is_left else x
        return (x // DEFAULT_TAB + 1) * DEFAULT_TAB

    def measure(self, paragraph: Paragraph, width: float) -> Block:
        shape = self.shape(paragraph)
        element_ = paragraph._p
        count, size = self.lines(paragraph, shape, width)
        line = shape.exact or size * LINE_HEIGHT * shape.spacing
        picture = max((int(e.get("cy")) / EMU for e in element_.iter(PICTURE_SIZE)), default=0)
        if picture:
            line = max(line, picture + size * (LINE_HEIGHT - 0.891))
        elif element_.find(MATH) is not None and next(element_.iter(FRACTION), None) is not None:
            line *= FRACTION_LINES
        marks = tuple(mark.get(NAME) for mark in element_.iter(BOOKMARK))
        return Block(count, line, shape.before, shape.after, shape.keep, shape.page_break, marks)

    def rows(self, table: Table) -> list[Block]:
        blocks: list[Block] = []
        header = 0.0
        for row in table._tbl.tr_lst:
            height = 0.0
            for cell in row.tc_lst:
                width = (cell.width or 0) / EMU - CELL_PADDING
                inside = [self.measure(Paragraph(p, table), width) for p in cell.p_lst]
                height = max(height, sum(b.before + b.height + b.after for b in inside))
            if row.trHeight_val is not None:
                height = max(height, row.trHeight_val / EMU)
            height += 0.5
            blocks.append(Block(1, height, header=header))
            if row.trPr is not None and row.trPr.find(qn("w:tblHeader")) is not None:
                header += height
        return blocks

    def turn(self, fresh: bool) -> None:
        self.page, self.y, self.after, self.fresh = self.page + 1, 0.0, 0.0, fresh

    def place(self, block: Block, height: float) -> None:
        if block.page_break and self.y > 0:
            self.turn(fresh=True)
        # Di antara dua paragraf, Word memakai jarak yang lebih besar, bukan jumlahnya.
        before = max(0, block.before - self.after) if self.y > 0 or self.fresh else 0
        room = int((height - self.y - before + 0.5) / block.line)
        if room < block.lines:
            # Word tidak meninggalkan satu baris sendirian di akhir atau awal halaman.
            if block.lines - room == 1:
                room -= 1
            if room < 2 and self.y > 0:
                self.turn(fresh=False)
                self.y = block.header
                before = 0
        for mark in block.marks:
            self.marks[mark] = self.page
        left = block.lines
        while (room := max(1, int((height - self.y - before + 0.5) / block.line))) < left:
            if left - room == 1 and room > 2:
                room -= 1
            left -= room
            before = 0
            self.turn(fresh=False)
        self.y += before + left * block.line + block.after
        self.after = block.after

    def flow(self, blocks: list[Block], height: float) -> None:
        """Letakkan isi satu bagian. Judul tidak boleh terpisah dari isi sesudahnya."""
        for index, block in enumerate(blocks):
            chained = index > 0 and blocks[index - 1].keep
            if block.keep and not chained and self.y > 0 and not block.page_break:
                needed, last, after = 0.0, index, self.after
                while last < len(blocks) - 1 and blocks[last].keep:
                    needed += max(after, blocks[last].before) - after
                    after = blocks[last].after
                    needed += blocks[last].height + after
                    last += 1
                follower = blocks[last]
                first = follower.lines if follower.lines <= 3 else 2
                needed += max(after, follower.before) - after + first * follower.line
                if self.y + needed > height + 0.5 and needed <= height:
                    self.turn(fresh=False)
            self.place(block, height)

    def run(self) -> Pages:
        sections = list(self.document.sections)
        starts: list[tuple[int, int, str]] = []
        blocks: list[Block] = []

        def close() -> None:
            section = sections[len(starts)]
            if starts:
                self.turn(fresh=True)
            numbering = section._sectPr.find(qn("w:pgNumType"))
            shape = "decimal" if numbering is None else numbering.get(qn("w:fmt"), "decimal")
            begin = None if numbering is None else numbering.get(qn("w:start"))
            if begin is None and starts:
                first, number, _ = starts[-1]
                begin = number + self.page - first
            starts.append((self.page, int(begin or 1), shape))
            height = section.page_height - section.top_margin - section.bottom_margin
            self.flow(blocks, height / EMU)
            blocks.clear()

        def width() -> float:
            section = sections[len(starts)]
            return (section.page_width - section.left_margin - section.right_margin) / EMU

        for item in self.document.element.body:
            if item.tag == qn("w:p"):
                blocks.append(self.measure(Paragraph(item, self.document._body), width()))
                if item.pPr is not None and item.pPr.find(qn("w:sectPr")) is not None:
                    close()
            elif item.tag == qn("w:tbl"):
                blocks += self.rows(Table(item, self.document._body))
        close()
        return Pages(self.marks, starts, self.page)


PICTURE_SIZE = qn("wp:extent")
MATH = qn("m:oMath")
FRACTION = qn("m:f")
BOOKMARK = qn("w:bookmarkStart")
NAME = qn("w:name")


def fill_page_numbers(document, pages: Pages) -> None:
    """Isi hasil sementara field PAGEREF dan NUMPAGES."""
    for code in list(document.element.iter(qn("w:instrText"))):
        match = PAGE_FIELDS.match(code.text or "")
        if not match or match[1] and match[1] not in pages.marks:
            continue
        run = element("w:r")
        text = element("w:t")
        text.text = pages.label(pages.marks[match[1]]) if match[1] else str(pages.total)
        run.append(text)
        code.getparent().getnext().addnext(run)
