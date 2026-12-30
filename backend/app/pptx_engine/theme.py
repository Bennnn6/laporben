"""Tema putih-biru. Warna, huruf, dan posisi ditulis di master dan layout, bukan per slide."""

import re

from pptx import Presentation
from pptx.enum.dml import MSO_THEME_COLOR
from pptx.opc.constants import RELATIONSHIP_TYPE
from pptx.oxml import parse_xml
from pptx.oxml.ns import nsdecls
from pptx.util import Inches

WIDTH, HEIGHT = 13.333, 7.5
SIDE = 0.8
CONTENT_WIDTH = WIDTH - 2 * SIDE
CONTENT_TOP, CONTENT_HEIGHT = 1.8, 4.8
COLUMN_GAP = 0.7
COLUMN_WIDTH = (CONTENT_WIDTH - COLUMN_GAP) / 2
HEADING_HEIGHT = 0.5

FONT = "Calibri"
COLORS = {
    "dk1": "1D2433",
    "lt1": "FFFFFF",
    "dk2": "1F458F",
    "lt2": "EDF1F8",
    "accent1": "1F458F",
    "accent2": "5B82C9",
    "accent3": "F2C230",
    "accent4": "2F7D6B",
    "accent5": "B4532F",
    "accent6": "5C6577",
}
LAYOUTS = {"title": 0, "points": 1, "columns": 4, "asset": 5}
FOOTER_TYPES = {"dt", "ftr", "sldNum"}

Box = tuple[float, float, float, float]


def place(shape, box: Box) -> None:
    left, top, width, height = box
    shape.left, shape.top = Inches(left), Inches(top)
    shape.width, shape.height = Inches(width), Inches(height)


def placeholder_type(shape) -> str:
    return shape._element.ph.get("type", "obj")


def text_defaults(
    shape,
    *,
    size: float,
    color: str = "tx1",
    bold: bool = False,
    align="l",
    anchor="t",
    bullet: bool = False,
) -> None:
    """Tulis gaya tingkat pertama di layout supaya slide mewarisinya."""
    frame = shape.text_frame
    properties = frame._txBody.bodyPr
    for side in ("lIns", "rIns", "tIns", "bIns"):
        properties.set(side, "0")
    properties.set("anchor", anchor)
    for child in list(properties):
        properties.remove(child)
    marks = (
        '<a:spcBef><a:spcPts val="1000"/></a:spcBef>'
        '<a:buClr><a:schemeClr val="accent1"/></a:buClr>'
        '<a:buFont typeface="Arial"/><a:buChar char="•"/>'
        if bullet
        else '<a:spcBef><a:spcPts val="0"/></a:spcBef><a:buNone/>'
    )
    indent = 'marL="285750" indent="-285750"' if bullet else 'marL="0" indent="0"'
    style = parse_xml(
        f'<a:lstStyle {nsdecls("a")}><a:lvl1pPr {indent} algn="{align}">{marks}'
        f'<a:defRPr sz="{int(size * 100)}" b="{int(bold)}"><a:solidFill>'
        f'<a:schemeClr val="{color}"/></a:solidFill></a:defRPr></a:lvl1pPr></a:lstStyle>'
    )
    old = frame._txBody.find("{http://schemas.openxmlformats.org/drawingml/2006/main}lstStyle")
    if old is not None:
        old.addprevious(style)
        frame._txBody.remove(old)
    else:
        properties.addnext(style)


def set_theme(master) -> None:
    part = master.part.part_related_by(RELATIONSHIP_TYPE.THEME)
    xml = part.blob.decode("utf-8")
    for name, color in COLORS.items():
        xml = re.sub(
            rf"(<a:{name}>).*?(</a:{name}>)", rf'\1<a:srgbClr val="{color}"/>\2', xml, flags=re.S
        )
    xml = re.sub(r'(<a:(?:major|minor)Font>\s*<a:latin typeface=")[^"]*', rf"\g<1>{FONT}", xml)
    part._blob = xml.encode("utf-8")


def setup_footer(shapes) -> None:
    boxes = {
        "ftr": (SIDE, 6.88, 9.0, 0.3),
        "sldNum": (WIDTH - SIDE - 1.5, 6.88, 1.5, 0.3),
    }
    for shape in list(shapes):
        kind = placeholder_type(shape)
        if kind == "dt":
            shape._element.getparent().remove(shape._element)
        elif kind in boxes:
            place(shape, boxes[kind])
            text_defaults(
                shape, size=12, color="accent6", align="l" if kind == "ftr" else "r", anchor="ctr"
            )


def setup_title_layout(layout) -> None:
    fill = layout.background.fill
    fill.solid()
    fill.fore_color.theme_color = MSO_THEME_COLOR.ACCENT_1
    title, subtitle = layout.placeholders[0], layout.placeholders[1]
    place(title, (SIDE, 2.1, 10.6, 2.2))
    text_defaults(title, size=44, color="bg1", bold=True, anchor="b")
    place(subtitle, (SIDE, 4.65, 10.6, 1.9))
    text_defaults(subtitle, size=20, color="bg1")
    for shape in list(layout.placeholders):
        if placeholder_type(shape) in FOOTER_TYPES:
            shape._element.getparent().remove(shape._element)


def setup_content_layout(layout) -> None:
    title, *others = layout.placeholders
    place(title, (SIDE, 0.55, CONTENT_WIDTH, 0.95))
    text_defaults(title, size=34, color="tx2", bold=True, anchor="ctr")
    bodies = [shape for shape in others if placeholder_type(shape) not in FOOTER_TYPES]
    if len(bodies) == 1:
        place(bodies[0], (SIDE, CONTENT_TOP, CONTENT_WIDTH, CONTENT_HEIGHT))
        text_defaults(bodies[0], size=24, bullet=True)
    elif bodies:
        for column in range(2):
            left = SIDE + column * (COLUMN_WIDTH + COLUMN_GAP)
            heading, body = bodies[2 * column], bodies[2 * column + 1]
            place(heading, (left, CONTENT_TOP, COLUMN_WIDTH, HEADING_HEIGHT))
            text_defaults(heading, size=22, color="tx1", bold=True)
            top = CONTENT_TOP + HEADING_HEIGHT + 0.1
            place(body, (left, top, COLUMN_WIDTH, CONTENT_HEIGHT - HEADING_HEIGHT - 0.1))
            text_defaults(body, size=20, bullet=True)
    setup_footer(layout.placeholders)


def new_presentation():
    """Kembalikan presentasi 16:9 dan layout menurut nama."""
    deck = Presentation()
    deck.slide_width, deck.slide_height = Inches(WIDTH), Inches(HEIGHT)
    master = deck.slide_master
    set_theme(master)
    place(master.placeholders[0], (SIDE, 0.55, CONTENT_WIDTH, 0.95))
    place(master.placeholders[1], (SIDE, CONTENT_TOP, CONTENT_WIDTH, CONTENT_HEIGHT))
    setup_footer(master.placeholders)

    layouts = {name: deck.slide_layouts[index] for name, index in LAYOUTS.items()}
    kept = {id(layout._element) for layout in layouts.values()}
    for layout in list(deck.slide_layouts):
        if id(layout._element) not in kept:
            deck.slide_layouts.remove(layout)
    setup_title_layout(layouts["title"])
    for name in ("points", "columns", "asset"):
        setup_content_layout(layouts[name])
    return deck, layouts
