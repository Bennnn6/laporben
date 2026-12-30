from dataclasses import dataclass

from app.schema import Figure, ProjectPayload, Table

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
        return f"{self.kind} {self.chapter}.{self.index}"


def number_assets(payload: ProjectPayload) -> dict[str, AssetLabel]:
    labels: dict[str, AssetLabel] = {}
    for chapter_number, chapter in enumerate(payload.chapters, start=1):
        counts = {"Gambar": 0, "Tabel": 0}
        for section in chapter.sections:
            for block in section.blocks:
                if isinstance(block, Figure):
                    kind = "Gambar"
                elif isinstance(block, Table):
                    kind = "Tabel"
                else:
                    continue
                counts[kind] += 1
                labels[block.id] = AssetLabel(kind, chapter_number, counts[kind])
    return labels
