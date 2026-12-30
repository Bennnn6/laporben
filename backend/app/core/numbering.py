from dataclasses import dataclass

from app.core.runs import upper
from app.schema import Chapter, Equation, Figure, ProjectPayload, ReportFormat, Table

ROMAN = [(10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")]


def roman(number: int) -> str:
    result = ""
    for value, symbol in ROMAN:
        while number >= value:
            result += symbol
            number -= value
    return result


@dataclass(frozen=True)
class AssetLabel:
    kind: str
    chapter: int
    index: int

    @property
    def text(self) -> str:
        number = f"{self.chapter}.{self.index}"
        return f"{self.kind} ({number})" if self.kind == "Persamaan" else f"{self.kind} {number}"


def number_assets(payload: ProjectPayload) -> dict[str, AssetLabel]:
    labels: dict[str, AssetLabel] = {}
    for chapter_number, chapter in enumerate(payload.chapters, start=1):
        counts = {"Gambar": 0, "Tabel": 0, "Persamaan": 0}
        for section in chapter.sections:
            for block in section.blocks:
                if isinstance(block, Figure):
                    kind = "Gambar"
                elif isinstance(block, Table):
                    kind = "Tabel"
                elif isinstance(block, Equation) and block.numbered:
                    kind = "Persamaan"
                else:
                    continue
                counts[kind] += 1
                labels[block.id] = AssetLabel(kind, chapter_number, counts[kind])
    return labels


def chapter_heading(report_format: ReportFormat, number: int, title: str) -> tuple[str, str]:
    """Nomor dan judul bab menurut gaya yang dipilih."""
    if report_format.chapter_style == "angka":
        return str(number), title
    shown = str(number) if report_format.chapter_style == "bab_angka" else roman(number)
    return f"BAB {shown}", upper(title)


def number_sections(chapter: Chapter, number: int) -> dict[str, tuple[int, str]]:
    """Tingkat dan nomor subbab. Sub-subbab tanpa induk naik menjadi subbab."""
    result: dict[str, tuple[int, str]] = {}
    second = third = 0
    for section in chapter.sections:
        if not section.title:
            continue
        if section.level == 3 and second:
            third += 1
            result[section.id] = (3, f"{number}.{second}.{third}")
        else:
            second, third = second + 1, 0
            result[section.id] = (2, f"{number}.{second}")
    return result
