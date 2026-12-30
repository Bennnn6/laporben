"""Generator slide PowerPoint. Posisi dan ukuran sudah dihitung di core/layout.py."""

import copy
import io

from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml import parse_xml
from pptx.oxml.ns import nsdecls
from pptx.util import Inches, Pt

from app.core.document import PreparedDocument, prepare
from app.core.layout import CAPTION_HEIGHT, CARD_PADDING, NUMBER_WIDTH, inset
from app.core.runs import unmark
from app.core.slides import Slide, SlideColumn, build_slides
from app.core.tables import SlideTable
from app.core.themes import Box, resolve_theme
from app.pptx_engine.theme import (
    fill,
    new_presentation,
    place,
    placeholder_type,
    solid,
    text_defaults,
)
from app.schema import ProjectPayload

IMAGE_PADDING = 0.12


def set_text(paragraph, text: str, size: int | None = None, bold: bool | None = None):
    run = paragraph.add_run()
    run.text = text
    if size:
        run.font.size = Pt(size)
    if bold is not None:
        run.font.bold = bold
    return run


def paint(run, role) -> None:
    """Warna teks memakai warna tema, supaya ikut berubah kalau temanya diganti."""
    properties = run._r.get_or_add_rPr()
    properties.insert(0, parse_xml(solid(role).replace(">", f" {nsdecls('a')}>", 1)))


class DeckWriter:
    def __init__(self, prepared: PreparedDocument):
        self.prepared = prepared
        self.identity = prepared.payload.identity
        self.theme = resolve_theme(prepared.payload.slides)
        self.deck, self.layouts = new_presentation(self.theme)

    def write(self) -> bytes:
        for plan in build_slides(self.prepared.payload):
            slide = getattr(self, f"{plan.kind}_slide")(plan)
            slide.notes_slide.notes_text_frame.text = plan.notes
        properties = self.deck.core_properties
        properties.title, properties.author = unmark(self.identity.title), self.identity.author
        buffer = io.BytesIO()
        self.deck.save(buffer)
        return buffer.getvalue()

    def add(self, layout_name: str, plan: Slide):
        layout = self.layouts[layout_name]
        slide = self.deck.slides.add_slide(layout)
        frame = slide.shapes.title.text_frame
        frame.text = plan.title
        style = self.theme.cover.title if layout_name == "title" else self.theme.content.title
        if plan.title_size != style.size:
            frame.paragraphs[0].runs[0].font.size = Pt(plan.title_size)
        if layout_name != "title":
            self.add_footer(slide, layout)
            content = self.theme.content
            self.add_logo(slide, content.logo, content.logo_align, content.logo_card)
        return slide

    def add_footer(self, slide, layout) -> None:
        """python-pptx tidak menyalin footer dan nomor slide dari layout."""
        for source in layout.placeholders:
            if placeholder_type(source) in ("ftr", "sldNum"):
                slide.shapes._spTree.append(copy.deepcopy(source._element))
        limit = int(self.theme.content.footer.box[2] * 9)
        for shape in slide.placeholders:
            if placeholder_type(shape) == "ftr":
                title = unmark(self.identity.title)
                short = title if len(title) <= limit else f"{title[: limit - 2].rstrip()}…"
                shape.text_frame.text = short

    def add_box(self, slide, box: Box, role, name: str, behind: bool = False):
        shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, *map(Inches, box))
        shape.name = name
        fill(shape, role)
        if behind:
            slide.shapes._spTree.insert(2, shape._element)
        return shape

    def fill_points(self, shape, column: SlideColumn, inherited: int) -> None:
        frame = shape.text_frame
        for index, point in enumerate(column.points):
            paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
            set_text(paragraph, point.text, None if column.size == inherited else column.size)
            if index and column.gap != 10:
                paragraph.space_before = Pt(column.gap)
            if column.start:
                numbering = parse_xml(
                    f'<a:buAutoNum {nsdecls("a")} type="arabicPeriod" startAt="{column.start}"/>'
                )
                properties = paragraph._p.get_or_add_pPr()
                properties.set("marL", "400050")
                properties.set("indent", "-400050")
                properties.append(numbering)

    # Jenis slide

    def fill_info(self, slide, plan: Slide) -> None:
        frame = slide.placeholders[1].text_frame
        size = None if plan.info_size == self.theme.cover.info.size else plan.info_size
        for index, line in enumerate(plan.info):
            paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
            set_text(paragraph, line, size, bold=index == 0 and len(plan.info) > 1)

    def title_slide(self, plan: Slide):
        slide = self.add("title", plan)
        self.fill_info(slide, plan)
        cover = self.theme.cover
        centered = cover.title.align == "ctr" or cover.logo[0] > 9
        self.add_logo(slide, cover.logo, "ctr" if centered else "l", cover.logo_card)
        return slide

    def add_logo(self, slide, box: Box, align: str, card: bool) -> None:
        if not self.prepared.logo:
            return
        if card:
            box = inset(box, 0.12)
        width, height = self.prepared.logo.fit(box[2], box[3])
        spare = {"l": 0, "ctr": 0.5, "r": 1}[align]
        left = box[0] + (box[2] - width) * spare
        top = box[1] + (box[3] - height) / 2
        if card:
            behind = (left - 0.12, top - 0.12, width + 0.24, height + 0.24)
            self.add_box(slide, behind, "paper", "Latar logo")
        picture = slide.shapes.add_picture(
            self.prepared.logo.stream(), *map(Inches, (left, top, width, height))
        )
        picture.name = "Logo kampus"
        picture._element.nvPicPr.cNvPr.set("descr", "Logo kampus")

    def closing_slide(self, plan: Slide):
        slide = self.add("title", plan)
        self.fill_info(slide, plan)
        return slide

    def points_slide(self, plan: Slide):
        if plan.cards:
            return self.cards_slide(plan)
        slide = self.add("points", plan)
        self.fill_points(slide.placeholders[1], plan.columns[0], self.theme.content.body_size)
        return slide

    def cards_slide(self, plan: Slide):
        slide = self.add("asset", plan)
        column = plan.columns[0]
        for index, (point, box) in enumerate(zip(column.points, plan.cards, strict=True)):
            card = self.add_box(slide, box, "surface", f"Poin {index + 1}")
            frame = card.text_frame
            frame.word_wrap = True
            frame.vertical_anchor = MSO_ANCHOR.MIDDLE if plan.card_rows else MSO_ANCHOR.TOP
            above = 0.1 if plan.card_rows else CARD_PADDING
            frame.margin_top = frame.margin_bottom = Inches(above)
            frame.margin_left = frame.margin_right = Inches(CARD_PADDING)
            paragraph = frame.paragraphs[0]
            if column.start and plan.card_rows:
                frame.margin_left = Inches(CARD_PADDING + NUMBER_WIDTH)
                self.row_number(slide, box, column.start + index)
            elif column.start:
                paragraph.alignment = PP_ALIGN.LEFT
                paint(set_text(paragraph, str(column.start + index), 26, True), "accent")
                paragraph = frame.add_paragraph()
            paragraph.alignment = PP_ALIGN.LEFT
            paint(set_text(paragraph, point.text, column.size), "text")
        return slide

    def row_number(self, slide, card: Box, number: int) -> None:
        left, top, _, height = card
        place_at = (left + CARD_PADDING, top, NUMBER_WIDTH, height)
        box = slide.shapes.add_textbox(*map(Inches, place_at))
        box.name = f"Nomor {number}"
        text_defaults(box, size=30, color="accent", bold=True, anchor="ctr")
        box.text_frame.text = str(number)

    def columns_slide(self, plan: Slide):
        slide = self.add("columns", plan)
        for index, column in enumerate(plan.columns):
            heading, body = slide.placeholders[1 + 2 * index], slide.placeholders[2 + 2 * index]
            heading.text_frame.text = column.heading
            place(heading, column.heading_box)
            place(body, column.box)
            self.fill_points(body, column, self.theme.content.column_size)
        for index, box in enumerate(plan.cards):
            self.add_box(slide, box, "surface", f"Latar kolom {index + 1}", behind=True)
        return slide

    def asset_slide(self, plan: Slide):
        slide = self.add("points" if plan.columns else "asset", plan)
        if plan.columns:
            body = slide.placeholders[1]
            place(body, plan.columns[0].box)
            self.fill_points(body, plan.columns[0], self.theme.content.body_size)
        left, top, width, height = plan.asset_box
        room = (left, top, width, height - CAPTION_HEIGHT)
        if plan.table:
            bottom, centered = self.table(slide, plan.table, room), False
        else:
            left, bottom = self.picture(slide, plan, room)
            centered = not plan.columns
        self.caption(slide, plan.caption, (left, bottom + 0.08, width), centered)
        return slide

    def picture(self, slide, plan: Slide, room: Box) -> tuple[float, float]:
        image = self.prepared.images[plan.asset_id]
        padding = IMAGE_PADDING if self.theme.image_card else 0
        left, top, room_width, room_height = inset(room, padding)
        width, height = image.fit(room_width, room_height)
        if not plan.columns:
            left += (room_width - width) / 2
        if self.theme.image_card:
            card = (left - padding, top - padding, width + 2 * padding, height + 2 * padding)
            self.add_box(slide, card, "paper", "Latar gambar")
        picture = slide.shapes.add_picture(image.stream(), *map(Inches, (left, top, width, height)))
        label = self.prepared.labels[plan.asset_id].text
        description = plan.caption.removeprefix(label).strip() or label
        picture._element.nvPicPr.cNvPr.set("descr", description)
        return left - padding if plan.columns else room[0], top + height + padding

    def table(self, slide, table: SlideTable, room: Box) -> float:
        left, top, _, _ = room
        rows, columns = len(table.cells), len(table.widths)
        total = sum(table.heights)
        frame = slide.shapes.add_table(
            rows, columns, *map(Inches, (left, top, sum(table.widths), total))
        )
        frame.name = "Tabel"
        for column, width in zip(frame.table.columns, table.widths, strict=True):
            column.width = Inches(width)
        for r, row in enumerate(table.cells):
            frame.table.rows[r].height = Inches(table.heights[r])
            for c, text in enumerate(row):
                cell = frame.table.cell(r, c)
                cell.vertical_anchor = MSO_ANCHOR.MIDDLE
                cell.margin_top = cell.margin_bottom = Inches(0.04)
                paragraph = cell.text_frame.paragraphs[0]
                paragraph.alignment = PP_ALIGN.CENTER if table.numeric[c] else PP_ALIGN.LEFT
                run = set_text(paragraph, text, table.size, bold=r == 0)
                paint(run, "on_accent" if r == 0 else "text")
                role = "accent" if r == 0 else ("surface" if r % 2 else "background")
                properties = cell._tc.get_or_add_tcPr()
                properties.append(parse_xml(solid(role).replace(">", f" {nsdecls('a')}>", 1)))
        return top + total

    def caption(self, slide, text: str, place_at: tuple[float, float, float], centered: bool):
        left, top, width = place_at
        size = 13 if len(text) * 13 * 0.5 / 72 <= width else 11
        box = slide.shapes.add_textbox(*map(Inches, (left, top, width, CAPTION_HEIGHT - 0.08)))
        box.name = "Keterangan"
        text_defaults(box, size=size, color="muted", align="ctr" if centered else "l")
        box.text_frame.word_wrap = True
        box.text_frame.text = text


def render_pptx(payload: ProjectPayload) -> bytes:
    return DeckWriter(prepare(payload)).write()
