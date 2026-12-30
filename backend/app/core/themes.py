"""Desain slide. Pratinjau dan generator PowerPoint membaca definisi yang sama."""

from typing import Literal

from pydantic import BaseModel

from app.schema import SlideDesign

WIDTH, HEIGHT = 13.333, 7.5

Box = tuple[float, float, float, float]
"""Kiri, atas, lebar, tinggi dalam inci."""

Role = Literal[
    "background", "surface", "text", "title", "accent", "shade", "on_accent", "muted", "paper"
]


class TextStyle(BaseModel):
    box: Box
    size: int
    smallest: int = 20
    color: Role
    bold: bool = False
    align: Literal["l", "ctr", "r"] = "l"
    anchor: Literal["t", "ctr", "b"] = "t"


class Shape(BaseModel):
    kind: Literal["rect", "ellipse", "triangle"] = "rect"
    """Triangle: segitiga dengan sudut siku-siku di kanan bawah."""
    box: Box
    color: Role


class Cover(BaseModel):
    background: Role
    shapes: list[Shape] = []
    title: TextStyle
    info: TextStyle
    logo: Box
    logo_card: bool = False


class Content(BaseModel):
    background: Role = "background"
    shapes: list[Shape] = []
    title: TextStyle
    body: Box
    body_size: int = 24
    column_size: int = 20
    footer: TextStyle
    number: TextStyle
    logo: Box
    logo_align: Literal["l", "r"] = "r"
    logo_card: bool = False


class Colors(BaseModel):
    background: str
    surface: str
    text: str
    title: str
    accent: str
    on_accent: str
    muted: str
    shade: str
    """Aksen yang lebih gelap, untuk bidang hias."""
    paper: str = "#FFFFFF"


class Fonts(BaseModel):
    heading: Literal["Calibri", "Cambria", "Arial"] = "Calibri"
    body: Literal["Calibri", "Cambria", "Arial"] = "Calibri"


class Theme(BaseModel):
    id: str
    name: str
    description: str
    accent: str
    dark: bool = False
    tinted: bool = False
    fonts: Fonts = Fonts()
    colors: Colors | None = None
    cover: Cover
    content: Content
    points: Literal["list", "cards", "auto"] = "list"
    """Auto: kartu untuk sampai empat poin pendek, selebihnya daftar."""
    asset_side: Literal["right", "left", "alternate", "below"] = "right"
    """Letak poin terhadap gambar atau tabel."""
    column_cards: bool = False
    image_card: bool = False


class ResolvedTheme(Theme):
    colors: Colors


def rgb(color: str) -> tuple[int, ...]:
    return tuple(int(color[i : i + 2], 16) for i in (1, 3, 5))


def mix(color: str, other: str, amount: float) -> str:
    """Campur color dengan other; amount 1 berarti seluruhnya other."""
    pairs = zip(rgb(color), rgb(other), strict=True)
    return "#" + "".join(f"{round(a + (b - a) * amount):02X}" for a, b in pairs)


def luminance(color: str) -> float:
    parts = [c / 255 for c in rgb(color)]
    linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def contrast(first: str, second: str) -> float:
    """Rasio kontras WCAG, dari 1 sampai 21."""
    high, low = sorted((luminance(first), luminance(second)), reverse=True)
    return (high + 0.05) / (low + 0.05)


def readable(color: str, background: str, target: float) -> str:
    """Gelapkan atau terangkan warna secukupnya sampai terbaca di atas latarnya."""
    end = "#000000" if luminance(background) > 0.18 else "#FFFFFF"
    for step in range(51):
        shade = mix(color, end, step / 50)
        if contrast(shade, background) >= target:
            return shade
    return end


def footer(left: float, width: float, color: Role = "muted", align="l", top=6.88) -> TextStyle:
    return TextStyle(
        box=(left, top, width, 0.3), size=12, smallest=12, color=color, align=align, anchor="ctr"
    )


THEMES: dict[str, Theme] = {
    theme.id: theme
    for theme in (
        Theme(
            id="kampus",
            name="Kampus",
            description="Putih dengan bidang miring dan logo kampus yang jelas",
            accent="#C4161C",
            cover=Cover(
                background="background",
                shapes=[
                    Shape(box=(10.0, 0, 3.333, HEIGHT), color="accent"),
                    Shape(kind="triangle", box=(7.9, 0, 2.1, HEIGHT), color="accent"),
                    Shape(kind="triangle", box=(9.6, 3.2, 3.733, 4.3), color="shade"),
                ],
                title=TextStyle(
                    box=(0.8, 1.95, 7.3, 2.7), size=38, color="text", bold=True, anchor="b"
                ),
                info=TextStyle(box=(0.8, 4.95, 6.8, 2.0), size=18, color="text"),
                logo=(0.8, 0.6, 3.2, 1.15),
            ),
            content=Content(
                shapes=[
                    Shape(box=(12.43, 6.75, 0.903, 0.75), color="accent"),
                    Shape(kind="triangle", box=(12.13, 6.75, 0.3, 0.75), color="accent"),
                ],
                title=TextStyle(
                    box=(0.8, 0.5, 9.7, 0.95), size=34, color="title", bold=True, anchor="ctr"
                ),
                body=(0.8, 1.75, 11.73, 4.75),
                body_size=28,
                column_size=24,
                footer=footer(0.8, 9.0, top=6.97),
                number=footer(12.43, 0.75, color="on_accent", align="ctr", top=6.97),
                logo=(10.73, 0.55, 1.8, 0.85),
            ),
            points="auto",
            column_cards=True,
        ),
        Theme(
            id="akademik",
            name="Akademik",
            description="Putih bersih, aman untuk sidang dan presentasi resmi",
            accent="#1F458F",
            cover=Cover(
                background="accent",
                title=TextStyle(
                    box=(0.8, 2.1, 10.6, 2.2), size=44, color="on_accent", bold=True, anchor="b"
                ),
                info=TextStyle(box=(0.8, 4.65, 10.6, 1.9), size=20, color="on_accent"),
                logo=(0.8, 0.7, 1.9, 1.3),
                logo_card=True,
            ),
            content=Content(
                title=TextStyle(
                    box=(0.8, 0.55, 9.7, 0.95), size=34, color="title", bold=True, anchor="ctr"
                ),
                body=(0.8, 1.8, 11.73, 4.8),
                body_size=28,
                column_size=24,
                footer=footer(0.8, 9.0),
                number=footer(11.03, 1.5, align="r"),
                logo=(10.73, 0.6, 1.8, 0.85),
            ),
        ),
        Theme(
            id="panel",
            name="Panel",
            description="Judul di panel berwarna, isi di sebelahnya",
            accent="#1F5C52",
            cover=Cover(
                background="background",
                shapes=[Shape(box=(0, 0, 4.9, HEIGHT), color="accent")],
                title=TextStyle(
                    box=(5.6, 1.0, 7.0, 5.5), size=42, color="title", bold=True, anchor="ctr"
                ),
                info=TextStyle(box=(0.6, 3.6, 3.8, 3.1), size=18, color="on_accent", anchor="b"),
                logo=(0.6, 0.7, 2.0, 1.5),
                logo_card=True,
            ),
            content=Content(
                shapes=[Shape(box=(0, 0, 4.0, HEIGHT), color="accent")],
                title=TextStyle(
                    box=(0.6, 0.8, 2.95, 4.6), size=32, color="on_accent", bold=True, smallest=18
                ),
                body=(4.7, 0.85, 7.9, 5.7),
                body_size=26,
                column_size=20,
                footer=footer(4.7, 6.6),
                number=footer(11.6, 1.0, align="r"),
                logo=(0.6, 5.85, 2.4, 1.0),
                logo_align="l",
                logo_card=True,
            ),
            asset_side="below",
        ),
        Theme(
            id="jurnal",
            name="Jurnal",
            description="Huruf berkait dan judul di tengah, seperti artikel ilmiah",
            accent="#7A1F2B",
            fonts=Fonts(heading="Cambria", body="Cambria"),
            cover=Cover(
                background="background",
                title=TextStyle(
                    box=(1.7, 2.25, 9.93, 2.3),
                    size=40,
                    color="title",
                    bold=True,
                    align="ctr",
                    anchor="ctr",
                ),
                info=TextStyle(box=(1.7, 4.8, 9.93, 1.8), size=20, color="text", align="ctr"),
                logo=(5.67, 0.6, 2.0, 1.5),
            ),
            content=Content(
                title=TextStyle(
                    box=(2.8, 0.6, 7.73, 0.95),
                    size=32,
                    color="title",
                    bold=True,
                    align="ctr",
                    anchor="ctr",
                ),
                body=(1.4, 1.95, 10.53, 4.6),
                body_size=26,
                column_size=22,
                footer=footer(1.4, 8.0),
                number=footer(10.43, 1.5, align="r"),
                logo=(10.63, 0.65, 1.6, 0.8),
            ),
            asset_side="left",
        ),
        Theme(
            id="malam",
            name="Malam",
            description="Latar gelap untuk ruangan redup atau layar besar",
            accent="#F2B84B",
            dark=True,
            cover=Cover(
                background="background",
                shapes=[Shape(kind="ellipse", box=(8.9, -2.6, 6.6, 6.6), color="accent")],
                title=TextStyle(
                    box=(0.8, 2.5, 9.0, 2.6), size=46, color="title", bold=True, anchor="b"
                ),
                info=TextStyle(box=(0.8, 5.35, 9.0, 1.6), size=18, color="text"),
                logo=(0.8, 0.7, 1.9, 1.3),
                logo_card=True,
            ),
            content=Content(
                title=TextStyle(
                    box=(0.8, 0.55, 9.7, 0.95), size=36, color="accent", bold=True, anchor="ctr"
                ),
                body=(0.8, 1.8, 11.73, 4.8),
                body_size=28,
                column_size=24,
                footer=footer(0.8, 9.0),
                number=footer(11.03, 1.5, align="r"),
                logo=(10.63, 0.55, 1.9, 0.95),
                logo_card=True,
            ),
            asset_side="alternate",
            image_card=True,
        ),
        Theme(
            id="kartu",
            name="Kartu",
            description="Tiap poin punya kotak sendiri, enak dijelaskan satu per satu",
            accent="#5B3E96",
            tinted=True,
            fonts=Fonts(heading="Arial", body="Calibri"),
            cover=Cover(
                background="background",
                shapes=[Shape(box=(0.8, 0.8, 11.73, 5.9), color="surface")],
                title=TextStyle(
                    box=(1.5, 2.3, 10.3, 2.2), size=38, color="title", bold=True, anchor="ctr"
                ),
                info=TextStyle(box=(1.5, 4.7, 10.3, 1.6), size=18, color="text"),
                logo=(1.5, 1.15, 1.8, 1.05),
            ),
            content=Content(
                title=TextStyle(
                    box=(0.6, 0.45, 10.1, 0.9), size=30, color="title", bold=True, anchor="ctr"
                ),
                body=(0.6, 1.6, 12.13, 5.0),
                body_size=26,
                column_size=22,
                footer=footer(0.6, 9.0),
                number=footer(11.23, 1.5, align="r"),
                logo=(10.93, 0.48, 1.8, 0.85),
                logo_card=True,
            ),
            points="cards",
            asset_side="right",
            column_cards=True,
            image_card=True,
        ),
        Theme(
            id="poster",
            name="Poster",
            description="Judul besar dan warna tegas, cocok untuk seminar atau lomba",
            accent="#B3243F",
            fonts=Fonts(heading="Arial", body="Arial"),
            cover=Cover(
                background="background",
                shapes=[Shape(box=(0, 0, WIDTH, 5.1), color="accent")],
                title=TextStyle(
                    box=(0.7, 0.7, 11.9, 3.9), size=52, color="on_accent", bold=True, anchor="b"
                ),
                info=TextStyle(box=(0.7, 5.45, 8.6, 1.6), size=18, color="text"),
                logo=(10.6, 5.45, 2.0, 1.6),
            ),
            content=Content(
                title=TextStyle(
                    box=(0.7, 0.45, 9.8, 1.2), size=44, color="title", bold=True, anchor="ctr"
                ),
                body=(0.7, 2.0, 11.93, 4.6),
                body_size=26,
                column_size=20,
                footer=footer(0.7, 9.0),
                number=footer(11.13, 1.5, align="r"),
                logo=(10.73, 0.6, 1.9, 0.9),
            ),
            asset_side="alternate",
            column_cards=True,
        ),
    )
}


def resolve_theme(design: SlideDesign) -> ResolvedTheme:
    """Terapkan warna pilihan pengguna, lalu pastikan semua teks tetap terbaca."""
    theme = THEMES[design.theme]
    chosen = design.accent or theme.accent
    if theme.dark:
        background, surface, text = "#10182B", "#1F2A44", "#F4F6FB"
    elif theme.tinted:
        background, surface, text = mix(chosen, "#FFFFFF", 0.9), "#FFFFFF", "#1D2433"
    else:
        background, surface, text = "#FFFFFF", mix(chosen, "#FFFFFF", 0.91), "#1D2433"
    accent = readable(chosen, background, 4.6)
    on_accent = max(("#FFFFFF", "#10182B"), key=lambda option: contrast(option, accent))
    colors = Colors(
        background=background,
        surface=surface,
        text=text,
        title=text if theme.dark else accent,
        accent=accent,
        on_accent=on_accent,
        shade=mix(accent, "#000000", 0.28),
        muted=readable("#A9B4C9" if theme.dark else "#5C6577", background, 4.6),
    )
    return ResolvedTheme(**theme.model_dump(exclude={"colors"}), colors=colors)
