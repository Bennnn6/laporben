"""Tabel di slide. Ukurannya dihitung sekali, dipakai pratinjau dan PowerPoint."""

from pydantic import BaseModel

from app.core.runs import is_numeric_column
from app.schema import Table

MAX_ROWS, MAX_COLUMNS = 8, 6
LONGEST_CELL = 60
LARGEST, SMALLEST = 20, 8
ROW_PADDING = 0.12
STRETCH = 1.8


class SlideTable(BaseModel):
    cells: list[list[str]]
    """Baris pertama adalah judul kolom."""
    numeric: list[bool]
    size: int = 0
    widths: list[float] = []
    heights: list[float] = []


def make_table(block: Table, plain) -> tuple[SlideTable, str]:
    """Tabel ringkas dan keterangan kalau ada baris atau kolom yang tidak ditampilkan."""

    def clip(text: str) -> str:
        text = plain(text)
        return text if len(text) <= LONGEST_CELL else f"{text[: LONGEST_CELL - 1].rstrip()}…"

    rows = [block.headers, *block.rows[:MAX_ROWS]]
    cells = [[clip(cell) for cell in row[:MAX_COLUMNS]] for row in rows]
    numeric = [is_numeric_column([row[c] for row in cells[1:]]) for c in range(len(cells[0]))]
    hidden = []
    if len(block.rows) > MAX_ROWS:
        hidden.append(f"{MAX_ROWS} dari {len(block.rows)} baris")
    if len(block.headers) > MAX_COLUMNS:
        hidden.append(f"{MAX_COLUMNS} dari {len(block.headers)} kolom")
    note = f" ({' dan '.join(hidden)}, tabel lengkap ada di laporan)" if hidden else ""
    return SlideTable(cells=cells, numeric=numeric), note


def fit_table(table: SlideTable, width: float, height: float, lines_needed) -> None:
    """Pilih huruf terbesar yang muat, lalu renggangkan barisnya mengisi ruang yang tersisa."""
    longest = [max(4, *(len(row[c]) for row in table.cells)) for c in range(len(table.numeric))]
    wanted = [min(28, n) for n in longest]
    natural = sum(wanted) * 0.24 + 0.5 * len(wanted)
    table_width = min(width, max(6.0, natural))
    table.widths = [table_width * n / sum(wanted) for n in wanted]

    def heights(size: int) -> list[float]:
        return [
            max(
                lines_needed(text, size, cell_width - 0.2)
                for text, cell_width in zip(row, table.widths, strict=True)
            )
            * size
            * 1.2
            / 72
            + ROW_PADDING
            for row in table.cells
        ]

    table.size = next(
        (size for size in range(LARGEST, SMALLEST, -1) if sum(heights(size)) <= height), SMALLEST
    )
    rows = heights(table.size)
    factor = max(1.0, min(STRETCH, height / sum(rows)))
    if sum(rows) > height:
        factor = height / sum(rows)
    table.heights = [row * factor for row in rows]
