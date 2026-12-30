"""Menulis desain ke tema, master, dan layout PowerPoint, supaya mudah diubah di PowerPoint."""

import re

from pptx import Presentation
from pptx.opc.constants import RELATIONSHIP_TYPE
from pptx.oxml import parse_xml
from pptx.oxml.ns import nsdecls, qn
from pptx.util import Inches

from app.core.themes import HEIGHT, WIDTH, Box, ResolvedTheme, Role, Shape, TextStyle, mix

LAYOUTS = {"title": 0, "points": 1, "columns": 4, "asset": 5}
FOOTER_TYPES = {"dt", "ftr", "sldNum"}

SCHEME: dict[Role, str] = {
    "background": "bg1",
    "surface": "bg2",
    "text": "tx1",
    "title": "tx2",
    "accent": "accent1",
    "shade": "accent4",
    "on_accent": "accent2",
    "paper": "accent3",
    "muted": "accent6",
}


def place(shape, box: Box) -> None:
    left, top, width, height = box
    shape.left, shape.top = Inches(left), Inches(top)
    shape.width, shape.height = Inches(width), Inches(height)


def placeholder_type(shape) -> str:
    return shape._element.ph.get("type", "obj")


def solid(role: Role) -> str:
    return f'<a:solidFill><a:schemeClr val="{SCHEME[role]}"/></a:solidFill>'


def fill(shape, role: Role) -> None:
    """Isi bentuk dengan warna tema, tanpa garis tepi dan bayangan."""
    properties = shape._element.spPr
    style = shape._element.find(qn("p:style"))
    if style is not None:
        shape._element.remove(style)
    for tag in ("a:solidFill", "a:ln", "a:effectLst"):
        for old in properties.findall(qn(tag)):
            properties.remove(old)
    for xml in (solid(role), "<a:ln><a:noFill/></a:ln>", "<a:effectLst/>"):
        name, rest = re.match(r"<(a:\w+)(.*)", xml, re.S).groups()
        properties.append(parse_xml(f"<{name} {nsdecls('a')}{rest}"))


def text_defaults(
    shape,
    *,
    size: float,
    color: Role = "text",
    bold: bool = False,
    align: str = "l",
    anchor: str = "t",
    bullet: bool = False,
) -> None:
    """Tulis gaya tingkat pertama di layout supaya slide mewarisinya."""
    body = shape.text_frame._txBody
    properties = body.bodyPr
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
        f'<a:defRPr sz="{int(size * 100)}" b="{int(bold)}">{solid(color)}</a:defRPr>'
        f"</a:lvl1pPr></a:lstStyle>"
    )
    old = body.find(qn("a:lstStyle"))
    if old is not None:
        old.addprevious(style)
        body.remove(old)
    else:
        properties.addnext(style)


def apply_style(shape, style: TextStyle) -> None:
    place(shape, style.box)
    text_defaults(
        shape,
        size=style.size,
        color=style.color,
        bold=style.bold,
        align=style.align,
        anchor=style.anchor,
    )


def set_theme(master, theme: ResolvedTheme) -> None:
    colors = theme.colors
    slots = {
        "dk1": colors.text,
        "lt1": colors.background,
        "dk2": colors.title,
        "lt2": colors.surface,
        "accent1": colors.accent,
        "accent2": colors.on_accent,
        "accent3": colors.paper,
        "accent4": colors.shade,
        "accent5": mix(colors.accent, colors.background, 0.6),
        "accent6": colors.muted,
        "hlink": colors.accent,
        "folHlink": colors.muted,
    }
    part = master.part.part_related_by(RELATIONSHIP_TYPE.THEME)
    xml = part.blob.decode("utf-8")
    for name, color in slots.items():
        xml = re.sub(
            rf"(<a:{name}>).*?(</a:{name}>)",
            rf'\1<a:srgbClr val="{color[1:]}"/>\2',
            xml,
            flags=re.S,
        )
    for slot, font in (("major", theme.fonts.heading), ("minor", theme.fonts.body)):
        xml = re.sub(rf'(<a:{slot}Font>\s*<a:latin typeface=")[^"]*', rf"\g<1>{font}", xml, count=1)
    part._blob = xml.encode("utf-8")


def set_background(layout, role: Role) -> None:
    common = layout._element.cSld
    for old in common.findall(qn("p:bg")):
        common.remove(old)
    common.insert(
        0,
        parse_xml(f"<p:bg {nsdecls('p', 'a')}><p:bgPr>{solid(role)}<a:effectLst/></p:bgPr></p:bg>"),
    )


def add_layout_shapes(layout, shapes: list[Shape]) -> None:
    """Hiasan ditaruh di layout, di belakang semua teks."""
    tree = layout._element.cSld.spTree
    for index, shape in enumerate(shapes):
        left, top, width, height = (Inches(value) for value in shape.box)
        preset, flip = (
            ("rtTriangle", ' flipH="1"') if shape.kind == "triangle" else (shape.kind, "")
        )
        tree.insert(
            2 + index,
            parse_xml(
                f"<p:sp {nsdecls('p', 'a')}><p:nvSpPr>"
                f'<p:cNvPr id="{900 + index}" name="Hiasan {index + 1}"/>'
                f'<p:cNvSpPr/><p:nvPr userDrawn="1"/></p:nvSpPr><p:spPr><a:xfrm{flip}>'
                f'<a:off x="{left}" y="{top}"/><a:ext cx="{width}" cy="{height}"/></a:xfrm>'
                f'<a:prstGeom prst="{preset}"><a:avLst/></a:prstGeom>{solid(shape.color)}'
                f"<a:ln><a:noFill/></a:ln></p:spPr></p:sp>"
            ),
        )


def setup_footer(shapes, theme: ResolvedTheme) -> None:
    styles = {"ftr": theme.content.footer, "sldNum": theme.content.number}
    for shape in list(shapes):
        kind = placeholder_type(shape)
        if kind == "dt":
            shape._element.getparent().remove(shape._element)
        elif kind in styles:
            apply_style(shape, styles[kind])


def setup_cover_layout(layout, theme: ResolvedTheme) -> None:
    set_background(layout, theme.cover.background)
    apply_style(layout.placeholders[0], theme.cover.title)
    apply_style(layout.placeholders[1], theme.cover.info)
    for shape in list(layout.placeholders):
        if placeholder_type(shape) in FOOTER_TYPES:
            shape._element.getparent().remove(shape._element)
    add_layout_shapes(layout, theme.cover.shapes)


def setup_content_layout(layout, theme: ResolvedTheme) -> None:
    content = theme.content
    set_background(layout, content.background)
    title, *others = layout.placeholders
    apply_style(title, content.title)
    bodies = [shape for shape in others if placeholder_type(shape) not in FOOTER_TYPES]
    if len(bodies) == 1:
        place(bodies[0], content.body)
        text_defaults(bodies[0], size=content.body_size, bullet=True)
    elif bodies:
        left, top, width, height = content.body
        half = (width - 0.6) / 2
        for column in range(2):
            x = left + column * (half + 0.6)
            place(bodies[2 * column], (x, top, half, 0.5))
            text_defaults(bodies[2 * column], size=content.column_size + 2, bold=True)
            place(bodies[2 * column + 1], (x, top + 0.6, half, height - 0.6))
            text_defaults(bodies[2 * column + 1], size=content.column_size, bullet=True)
    setup_footer(layout.placeholders, theme)
    add_layout_shapes(layout, content.shapes)


def new_presentation(theme: ResolvedTheme):
    """Kembalikan presentasi 16:9 dan layout menurut nama."""
    deck = Presentation()
    deck.slide_width, deck.slide_height = Inches(WIDTH), Inches(HEIGHT)
    master = deck.slide_master
    set_theme(master, theme)
    place(master.placeholders[0], theme.content.title.box)
    place(master.placeholders[1], theme.content.body)
    setup_footer(master.placeholders, theme)

    layouts = {name: deck.slide_layouts[index] for name, index in LAYOUTS.items()}
    kept = {id(layout._element) for layout in layouts.values()}
    for layout in list(deck.slide_layouts):
        if id(layout._element) not in kept:
            deck.slide_layouts.remove(layout)
    setup_cover_layout(layouts["title"], theme)
    for name in ("points", "columns", "asset"):
        setup_content_layout(layouts[name], theme)
    return deck, layouts
