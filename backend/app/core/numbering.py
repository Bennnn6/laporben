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
    chapter: str
    index: int

    @property
    def text(self) -> str:
        number = f"{self.chapter}.{self.index}"
        return f"{self.kind} ({number})" if self.kind == "Persamaan" else f"{self.kind} {number}"


def number_chapters(payload: ProjectPayload) -> list[tuple[str, Chapter]]:
    """Bab bernomor angka, lalu lampiran bernomor huruf, sesuai urutan cetaknya."""
    main = [chapter for chapter in payload.chapters if chapter.role != "appendix"]
    extra = [chapter for chapter in payload.chapters if chapter.role == "appendix"]
    numbered = [(str(number), chapter) for number, chapter in enumerate(main, start=1)]
    return numbered + [(chr(65 + index), chapter) for index, chapter in enumerate(extra)]


def number_assets(payload: ProjectPayload) -> dict[str, AssetLabel]:
    labels: dict[str, AssetLabel] = {}
    for chapter_number, chapter in number_chapters(payload):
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


def chapter_heading(report_format: ReportFormat, number: str, title: str) -> tuple[str, str]:
    """Nomor dan judul bab menurut gaya yang dipilih. Nomor huruf berarti lampiran."""
    if number.isalpha():
        if report_format.chapter_style == "angka":
            return f"Lampiran {number}.", title
        return f"LAMPIRAN {number}", upper(title)
    if report_format.chapter_style == "angka":
        return number, title
    shown = number if report_format.chapter_style == "bab_angka" else roman(int(number))
    return f"BAB {shown}", upper(title)


def references_title(payload: ProjectPayload) -> tuple[str, str]:
    """Di dokumen CD, daftar pustaka ikut bernomor seperti bab."""
    if payload.format.chapter_style != "angka":
        return "", "DAFTAR PUSTAKA"
    main = [chapter for chapter in payload.chapters if chapter.role != "appendix"]
    number = str(len(main) + 1) if payload.identity.is_capstone_document() else ""
    return number, "Daftar Pustaka"


def number_sections(chapter: Chapter, number: str) -> dict[str, tuple[int, str]]:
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
