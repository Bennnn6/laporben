"""Ukuran halaman dan gaya teks sesuai format laporan kampus."""

from docx.enum.style import WD_STYLE_TYPE
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

from app.docx_engine.oxml import element
from app.schema import ReportFormat

FONTS = {"times": ("Times New Roman", 12), "arial": ("Arial", 11)}
PAGE_WIDTH, PAGE_HEIGHT = 21.0, 29.7
BLACK = RGBColor(0, 0, 0)


def page_margins(report_format: ReportFormat) -> tuple[float, float, float, float]:
    """Atas, kanan, bawah, kiri dalam cm."""
    left, *rest = map(float, report_format.margin.split("-"))
    top, right, bottom = rest or (left, left, left)
    return top, right, bottom, left


def text_width(report_format: ReportFormat) -> float:
    _, right, _, left = page_margins(report_format)
    return PAGE_WIDTH - left - right


def setup_page(section, report_format: ReportFormat) -> None:
    section.page_width, section.page_height = Cm(PAGE_WIDTH), Cm(PAGE_HEIGHT)
    top, right, bottom, left = map(Cm, page_margins(report_format))
    section.top_margin, section.right_margin = top, right
    section.bottom_margin, section.left_margin = bottom, left


def set_font(style, name: str, size: float, bold: bool = False) -> None:
    style.font.name = name
    style.font.size = Pt(size)
    style.font.bold = bold
    style.font.italic = False
    style.font.color.rgb = BLACK
    fonts = style.element.get_or_add_rPr().get_or_add_rFonts()
    for key in list(fonts.attrib):
        if key.endswith("Theme"):
            del fonts.attrib[key]
    for slot in ("ascii", "hAnsi", "eastAsia", "cs"):
        fonts.set(qn(f"w:{slot}"), name)


def get_style(document, name: str, base: str = "Normal"):
    if name in document.styles:
        return document.styles[name]
    style = document.styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
    style.base_style = document.styles[base]
    return style


def setup_styles(document, report_format: ReportFormat, coursework: bool = False) -> None:
    """Tugas besar memakai judul 12 pt dan menjorok 1,27 cm, selain itu ukuran buku fakultas."""
    indent = 1.27 if coursework else 1.0
    title_size = 12 if coursework else 14
    after = 12 if coursework else 18
    font, size = FONTS[report_format.font]
    spacing = report_format.spacing
    styles = document.styles

    language = element("w:lang", val="id-ID", eastAsia="id-ID")
    defaults = styles.element.find(qn("w:docDefaults")).find(".//" + qn("w:rPr"))
    for old in defaults.findall(qn("w:lang")):
        defaults.remove(old)
    defaults.append(language)

    def shape(
        name,
        *,
        size=size,
        bold=False,
        align=WD_ALIGN_PARAGRAPH.LEFT,
        line=spacing,
        before=0,
        after=0,
        indent=0.0,
        left=0.0,
        keep=False,
        base="Normal",
    ):
        style = get_style(document, name, base)
        set_font(style, font, size, bold)
        layout = style.paragraph_format
        layout.alignment = align
        layout.line_spacing = line
        layout.space_before, layout.space_after = Pt(before), Pt(after)
        layout.first_line_indent, layout.left_indent = Cm(indent), Cm(left)
        layout.keep_with_next = keep
        layout.widow_control = True
        return style

    center, justify = WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.JUSTIFY
    shape("Normal")
    shape("Body Text", align=justify, indent=indent)
    shape("List Paragraph", align=justify)
    chapter = shape("Heading 1", size=title_size, bold=True, align=center, after=after, keep=True)
    chapter.paragraph_format.page_break_before = True
    if report_format.chapter_style == "angka":
        chapter = shape(
            "Heading 1", size=14, bold=True, before=18, after=6, indent=-1.0, left=1.0, keep=True
        )
        chapter.paragraph_format.page_break_before = False
        chapter.paragraph_format.tab_stops.add_tab_stop(Cm(1.0))
    for name in ("Judul Awal", "Judul Daftar"):
        shape(name, size=title_size, bold=True, align=center, after=after, keep=True)
    # Tingkat garis besar membuat halaman awal ikut masuk daftar isi.
    get_style(document, "Judul Awal").element.get_or_add_pPr().append(
        element("w:outlineLvl", val="0")
    )
    heading = shape(
        "Heading 2", bold=True, before=12, after=6, indent=-indent, left=indent, keep=True
    )
    heading.paragraph_format.tab_stops.add_tab_stop(Cm(indent))
    third = shape(
        "Heading 3", bold=coursework, before=8, after=4, indent=-1.27, left=1.27, keep=True
    )
    third.paragraph_format.tab_stops.add_tab_stop(Cm(1.27))
    telkom = report_format.guideline == "telkom" and not coursework
    caption_size = size if telkom else size - 1
    shape("Caption", size=caption_size, bold=telkom, align=center, line=1.0, before=6, after=12)
    shape("Sampul", align=center, line=1.15)
    table_size = size - 2 if coursework else size - 1
    shape("Isi Tabel", size=table_size, line=1.0, before=2, after=2)
    shape("Sumber", size=size - 2, line=1.15, before=3, after=8)
    equation = shape("Rumus", line=1.15, before=6, after=6)
    width = text_width(report_format)
    equation.paragraph_format.tab_stops.add_tab_stop(Cm(width / 2), WD_TAB_ALIGNMENT.CENTER)
    equation.paragraph_format.tab_stops.add_tab_stop(Cm(width), WD_TAB_ALIGNMENT.RIGHT)
    shape("Pustaka", line=1.0, after=8, indent=-1.0, left=1.0)

    right = Cm(text_width(report_format))
    listing = shape("table of figures", line=1.15, after=4, left=2.25, indent=-2.25)
    listing.paragraph_format.right_indent = Cm(1.0)
    listing.paragraph_format.tab_stops.add_tab_stop(
        right, WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS
    )
    for level, bold in ((1, True), (2, False), (3, False)):
        toc = shape(
            f"toc {level}",
            bold=bold,
            before=6 if level == 1 else 0,
            line=1.15,
            left=0.75 * (level - 1),
        )
        stops = toc.paragraph_format.tab_stops
        if level > 1:
            stops.add_tab_stop(Cm(1.75 if level == 2 else 2.85))
        stops.add_tab_stop(right, WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS)
