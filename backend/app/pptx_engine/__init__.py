"""Generator slide PowerPoint."""

import copy
import io
import math

from pptx.enum.dml import MSO_THEME_COLOR
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml import parse_xml
from pptx.oxml.ns import nsdecls
from pptx.util import Inches, Pt

from app.core.document import PreparedDocument, prepare
from app.core.runs import is_numeric_column
from app.core.slides import Slide, SlideColumn, build_slides
from app.pptx_engine.theme import (
    COLUMN_WIDTH,
    CONTENT_HEIGHT,
    CONTENT_TOP,
    CONTENT_WIDTH,
    HEADING_HEIGHT,
    SIDE,
    WIDTH,
    new_presentation,
    place,
    placeholder_type,
    text_defaults,
)
from app.schema import ProjectPayload, Table

MAX_TABLE_ROWS, MAX_TABLE_COLUMNS = 8, 6
CAPTION_HEIGHT = 0.4
SIDE_TEXT_WIDTH = 3.9


def lines_needed(text: str, size: float, width: float, letter=0.5) -> int:
    """Perkiraan jumlah baris; lebar rata-rata huruf Calibri sekitar setengah ukurannya."""
    per_line = max(1, int(width * 72 / (size * letter)))
    return max(1, math.ceil(len(text) / per_line))


def fitting_size(texts: list[str], width: float, height: float, largest: int, smallest=14) -> int:
    for size in range(largest, smallest, -1):
        total = sum(lines_needed(text, size, width - 0.3) * size * 1.2 + 10 for text in texts)
        if total <= height * 72:
            return size
    return smallest


class DeckWriter:
    def __init__(self, prepared: PreparedDocument):
        self.prepared = prepared
        self.identity = prepared.payload.identity
        self.deck, self.layouts = new_presentation()
        self.tables = {
            block.id: block
            for chapter in prepared.payload.chapters
            for section in chapter.sections
            for block in section.blocks
            if isinstance(block, Table)
        }

    def write(self) -> bytes:
        for plan in build_slides(self.prepared.payload):
            slide = getattr(self, f"{plan.kind}_slide")(plan)
            slide.notes_slide.notes_text_frame.text = plan.notes
        properties = self.deck.core_properties
        properties.title, properties.author = self.identity.title, self.identity.author
        buffer = io.BytesIO()
        self.deck.save(buffer)
        return buffer.getvalue()

    def add(self, layout_name: str, title: str):
        layout = self.layouts[layout_name]
        slide = self.deck.slides.add_slide(layout)
        slide.shapes.title.text = title
        if layout_name != "title":
            size = fitting_size([title], CONTENT_WIDTH, 0.95, 34, 20)
            if size < 34:
                slide.shapes.title.text_frame.paragraphs[0].runs[0].font.size = Pt(size)
            self.add_footer(slide, layout)
        return slide

    def add_footer(self, slide, layout) -> None:
        """python-pptx tidak menyalin footer dan nomor slide dari layout."""
        for source in layout.placeholders:
            if placeholder_type(source) in ("ftr", "sldNum"):
                slide.shapes._spTree.append(copy.deepcopy(source._element))
        for shape in slide.placeholders:
            if placeholder_type(shape) == "ftr":
                title = self.identity.title
                shape.text_frame.text = title if len(title) <= 90 else f"{title[:88].rstrip()}…"

    def fill_points(self, shape, column: SlideColumn, box, largest: int) -> None:
        frame = shape.text_frame
        texts = [point.text for point in column.points]
        size = fitting_size(texts, box[0], box[1], largest)
        for index, text in enumerate(texts):
            paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
            run = paragraph.add_run()
            run.text = text
            if column.start:
                numbering = parse_xml(
                    f'<a:buAutoNum {nsdecls("a")} type="arabicPeriod" startAt="{column.start}"/>'
                )
                properties = paragraph._p.get_or_add_pPr()
                properties.set("marL", "400050")
                properties.set("indent", "-400050")
                properties.append(numbering)
            if size != largest:
                run.font.size = Pt(size)

    def title_slide(self, plan: Slide):
        slide = self.add("title", plan.title)
        size = fitting_size([plan.title], 10.6, 2.2, 44, 24)
        slide.shapes.title.text_frame.paragraphs[0].runs[0].font.size = Pt(size)
        identity = self.identity
        lines = [
            " / ".join(filter(None, [identity.author, identity.student_id])),
            identity.study_program,
            ", ".join(filter(None, [identity.faculty, identity.university])),
            str(identity.year or ""),
        ]
        frame = slide.placeholders[1].text_frame
        for index, line in enumerate(filter(None, lines)):
            paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
            run = paragraph.add_run()
            run.text = line
            run.font.bold = index == 0
        if self.prepared.logo:
            self.add_logo(slide)
        return slide

    def add_logo(self, slide) -> None:
        width, height = self.prepared.logo.fit(1.6, 1.0)
        card = slide.shapes.add_shape(1, *map(Inches, (SIDE, 0.7, width + 0.3, height + 0.3)))
        card.fill.solid()
        card.fill.fore_color.theme_color = MSO_THEME_COLOR.BACKGROUND_1
        card.line.fill.background()
        card.shadow.inherit = False
        card.name = "Latar logo"
        picture = slide.shapes.add_picture(
            self.prepared.logo.stream(), *map(Inches, (SIDE + 0.15, 0.85, width, height))
        )
        picture._element.nvPicPr.cNvPr.set("descr", "Logo kampus")

    def closing_slide(self, plan: Slide):
        slide = self.add("title", plan.title)
        contact = " / ".join(filter(None, [self.identity.author, self.identity.student_id]))
        slide.placeholders[1].text_frame.text = contact
        return slide

    def points_slide(self, plan: Slide):
        slide = self.add("points", plan.title)
        self.fill_points(
            slide.placeholders[1], plan.columns[0], (CONTENT_WIDTH, CONTENT_HEIGHT), 24
        )
        return slide

    def columns_slide(self, plan: Slide):
        slide = self.add("columns", plan.title)
        height = CONTENT_HEIGHT - HEADING_HEIGHT - 0.1
        for index, column in enumerate(plan.columns):
            slide.placeholders[1 + 2 * index].text_frame.text = column.heading
            self.fill_points(slide.placeholders[2 + 2 * index], column, (COLUMN_WIDTH, height), 20)
        return slide

    def asset_slide(self, plan: Slide):
        points = plan.columns[0].points if plan.columns else []
        slide = self.add("points" if points else "asset", plan.title)
        width = CONTENT_WIDTH - (SIDE_TEXT_WIDTH + 0.5 if points else 0)
        if points:
            body = slide.placeholders[1]
            place(
                body, (WIDTH - SIDE - SIDE_TEXT_WIDTH, CONTENT_TOP, SIDE_TEXT_WIDTH, CONTENT_HEIGHT)
            )
            self.fill_points(body, plan.columns[0], (SIDE_TEXT_WIDTH, CONTENT_HEIGHT), 20)
        height = CONTENT_HEIGHT - CAPTION_HEIGHT - 0.1
        if plan.asset_id in self.tables:
            bottom, note = self.table(slide, self.tables[plan.asset_id], width, height)
            caption = f"{plan.caption}{note}"
        else:
            bottom = self.picture(slide, plan, width, height)
            caption = plan.caption
        self.caption(slide, caption, width, bottom + 0.1)
        return slide

    def picture(self, slide, plan: Slide, width: float, height: float) -> float:
        image = self.prepared.images[plan.asset_id]
        shown_width, shown_height = image.fit(width, height)
        left = SIDE if plan.columns else SIDE + (width - shown_width) / 2
        picture = slide.shapes.add_picture(
            image.stream(), *map(Inches, (left, CONTENT_TOP, shown_width, shown_height))
        )
        label = self.prepared.labels[plan.asset_id].text
        description = plan.caption.removeprefix(label).strip() or label
        picture._element.nvPicPr.cNvPr.set("descr", description)
        return CONTENT_TOP + shown_height

    def table(self, slide, block: Table, width: float, height: float) -> tuple[float, str]:
        clip = 60
        headers = block.headers[:MAX_TABLE_COLUMNS]
        rows = [row[:MAX_TABLE_COLUMNS] for row in block.rows[:MAX_TABLE_ROWS]]
        cells = [
            [
                text if len(text) <= clip else f"{text[: clip - 1].rstrip()}…"
                for text in map(self.prepared.plain, row)
            ]
            for row in [headers, *rows]
        ]
        longest = [max(4, *(len(row[c]) for row in cells)) for c in range(len(headers))]
        wanted = [min(28, n) for n in longest]
        table_width = min(width, max(5.0, sum(wanted) * 0.17 + 0.4 * len(wanted)))
        widths = [table_width * n / sum(wanted) for n in wanted]

        def row_heights(size: int) -> list[float]:
            return [
                max(
                    lines_needed(text, size, w - 0.2, 0.46)
                    for text, w in zip(row, widths, strict=True)
                )
                * size
                * 1.2
                / 72
                + 0.14
                for row in cells
            ]

        size = next((s for s in range(18, 9, -1) if sum(row_heights(s)) <= height), 9)
        heights = row_heights(size)
        frame = slide.shapes.add_table(
            len(cells),
            len(headers),
            Inches(SIDE),
            Inches(CONTENT_TOP),
            Inches(table_width),
            Inches(min(height, sum(heights))),
        )
        frame.name = "Tabel"
        for column, column_width in zip(frame.table.columns, widths, strict=True):
            column.width = Inches(column_width)
        numeric = [is_numeric_column([row[c] for row in cells[1:]]) for c in range(len(headers))]
        for r, row in enumerate(cells):
            frame.table.rows[r].height = Inches(heights[r])
            for c, text in enumerate(row):
                cell = frame.table.cell(r, c)
                cell.vertical_anchor = MSO_ANCHOR.MIDDLE
                paragraph = cell.text_frame.paragraphs[0]
                paragraph.alignment = PP_ALIGN.CENTER if numeric[c] else PP_ALIGN.LEFT
                run = paragraph.add_run()
                run.text = text
                run.font.size = Pt(size)

        hidden = []
        if len(block.rows) > MAX_TABLE_ROWS:
            hidden.append(f"{MAX_TABLE_ROWS} dari {len(block.rows)} baris")
        if len(block.headers) > MAX_TABLE_COLUMNS:
            hidden.append(f"{MAX_TABLE_COLUMNS} dari {len(block.headers)} kolom")
        note = f" ({' dan '.join(hidden)}, tabel lengkap ada di laporan)" if hidden else ""
        return CONTENT_TOP + min(height, sum(heights)), note

    def caption(self, slide, text: str, width: float, top: float) -> None:
        box = slide.shapes.add_textbox(*map(Inches, (SIDE, top, width, CAPTION_HEIGHT)))
        box.name = "Keterangan"
        text_defaults(box, size=14, color="accent6")
        box.text_frame.word_wrap = True
        box.text_frame.text = text


def render_pptx(payload: ProjectPayload) -> bytes:
    return DeckWriter(prepare(payload)).write()
