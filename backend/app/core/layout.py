"""Menghitung posisi dan ukuran huruf setiap slide menurut desain yang dipilih."""

import math

from app.core.tables import fit_table
from app.core.themes import Box, ResolvedTheme, TextStyle

LETTER_WIDTH = {"Calibri": 0.5, "Cambria": 0.53, "Arial": 0.55}
SIDE_TEXT = 3.9
GAP = 0.5
CARD_GAP = 0.3
CARD_PADDING = 0.28
HEADING = 0.5
SMALLEST_BODY = 14
CAPTION_HEIGHT = 0.45
NUMBER_WIDTH = 0.75
SMALLEST_ROW = 18
AUTO_CARDS = 4
SMALLEST_GAP, LARGEST_GAP = 10, 32
"""Jarak antarpoin dalam pt."""


def lines_needed(text: str, size: float, width: float, letter: float = 0.5) -> int:
    per_line = max(1, int(width * 72 / (size * letter)))
    return max(1, math.ceil(len(text) / per_line))


def fitting_size(
    texts: list[str],
    width: float,
    height: float,
    largest: int,
    smallest: int = SMALLEST_BODY,
    letter: float = 0.5,
) -> int:
    for size in range(largest, smallest, -1):
        total = sum(
            lines_needed(text, size, width - 0.3, letter) * size * 1.2 + 10 for text in texts
        )
        if total <= height * 72:
            return size
    return smallest


def text_height(texts: list[str], size: int, width: float, letter: float) -> float:
    """Tinggi teks dalam inci, belum termasuk jarak antarpoin."""
    return sum(lines_needed(text, size, width - 0.3, letter) * size * 1.2 for text in texts) / 72


def spread(column, width: float, height: float, letter: float) -> None:
    """Renggangkan poin supaya mengisi ruang yang tersisa."""
    texts = [point.text for point in column.points]
    spare = height * 0.9 - text_height(texts, column.size, width, letter)
    gap = spare * 72 / max(1, len(texts))
    column.gap = round(max(SMALLEST_GAP, min(LARGEST_GAP, gap)))


def inset(box: Box, padding: float) -> Box:
    left, top, width, height = box
    return left + padding, top + padding, width - 2 * padding, height - 2 * padding


def card_rows(count: int, body: Box) -> list[Box]:
    """Kartu selebar slide yang ditumpuk ke bawah."""
    left, top, width, height = body
    row_height = min(1.6 if count <= 2 else 1.4, (height - CARD_GAP * (count - 1)) / count)
    return [(left, top + n * (row_height + CARD_GAP), width, row_height) for n in range(count)]


def card_grid(count: int, body: Box) -> list[Box]:
    """Satu sampai tiga kartu sebaris, empat jadi 2x2, lima jadi tiga di atas dua."""
    rows = {4: [2, 2], 5: [3, 2]}.get(count, [count])
    left, top, width, height = body
    row_height = (height - CARD_GAP * (len(rows) - 1)) / len(rows)
    if len(rows) == 1:
        row_height = min(row_height, 3.6)
    boxes = []
    for r, columns in enumerate(rows):
        card_width = (width - CARD_GAP * (columns - 1)) / columns
        boxes += [
            (
                left + c * (card_width + CARD_GAP),
                top + r * (row_height + CARD_GAP),
                card_width,
                row_height,
            )
            for c in range(columns)
        ]
    return boxes


def row_sizes(texts: list[str], cards: list[Box], beside: float, largest: int, letter) -> int:
    """Huruf terbesar yang muat di semua kartu baris."""

    def fits(size: int) -> bool:
        return all(
            lines_needed(text, size, width - 2 * CARD_PADDING - beside, letter) * size * 1.2
            <= (height - 0.2) * 72
            for text, (_, _, width, height) in zip(texts, cards, strict=True)
        )

    return next((size for size in range(largest, SMALLEST_BODY, -1) if fits(size)), SMALLEST_BODY)


def lay_out_cards(slide, body: Box, largest: int, letter: float) -> None:
    column = slide.columns[0]
    texts = [point.text for point in column.points]
    number = NUMBER_WIDTH if column.start else 0.0
    rows = card_rows(len(texts), body)
    size = row_sizes(texts, rows, number, largest, letter)
    slide.card_rows = size >= SMALLEST_ROW
    if slide.card_rows:
        slide.cards, column.size = rows, size
        return
    slide.cards = card_grid(len(texts), body)
    above = 0.55 if column.start else 0.0
    column.size = min(
        fitting_size(
            [text],
            width - 2 * CARD_PADDING + 0.3,
            height - 2 * CARD_PADDING - above + 0.14,
            largest,
            letter=letter,
        )
        for text, (_, _, width, height) in zip(texts, slide.cards, strict=True)
    )


def split_asset(body: Box, side: str, text: float) -> tuple[Box, Box]:
    """Bagi area isi menjadi tempat gambar dan tempat poin. text: tinggi poin kalau di bawah."""
    left, top, width, height = body
    if side == "below":
        asset_height = height - text - 0.25
        text_top = top + asset_height + 0.25
        return (left, top, width, asset_height), (left, text_top, width, text)
    asset_width = width - SIDE_TEXT - GAP
    if side == "left":
        return (left + SIDE_TEXT + GAP, top, asset_width, height), (left, top, SIDE_TEXT, height)
    return (left, top, asset_width, height), (left + asset_width + GAP, top, SIDE_TEXT, height)


def lay_out_asset(slide, theme: ResolvedTheme, asset_count: int, letter: float) -> None:
    body = theme.content.body
    slide.asset_box = body
    if slide.columns:
        column = slide.columns[0]
        texts = [point.text for point in column.points]
        side = theme.asset_side
        if side == "alternate":
            side = "left" if asset_count % 2 else "right"
        # Tabel dengan sedikit penjelasan memakai lebar penuh, poinnya pindah ke bawah.
        below = text_height(texts, 20, body[2], letter) + 0.14 * len(texts) + 0.1
        if slide.table and below <= body[3] * 0.3:
            side = "below"
        needed = body[3] * 0.4 - 0.25 if side == "below" and not slide.table else below
        slide.asset_box, column.box = split_asset(body, side, min(needed, body[3] * 0.4))
        _, _, width, height = column.box
        column.size = fitting_size(texts, width, height, 22, letter=letter)
        if side == "below":
            column.gap = SMALLEST_GAP
        else:
            spread(column, width, height * 0.8, letter)
    if slide.table:
        _, _, width, height = slide.asset_box
        fit_table(
            slide.table,
            width,
            height - CAPTION_HEIGHT,
            lambda text, size, cell: lines_needed(text, size, cell, letter * 0.92),
        )


def title_size(text: str, style: TextStyle, font: str) -> int:
    _, _, width, height = style.box
    # Judul tebal sedikit lebih lebar, dan satu kata panjang tidak boleh terpotong.
    letter = LETTER_WIDTH[font] * 1.08
    size = fitting_size([text], width + 0.2, height + 0.1, style.size, style.smallest, letter)
    longest = max(map(len, text.split()), default=1)
    return max(12, min(size, int(width * 72 / (longest * letter * 1.05))))


def lay_out(slides: list, theme: ResolvedTheme) -> None:
    """Isi kolom posisi dan ukuran pada setiap slide."""
    content = theme.content
    letter = LETTER_WIDTH[theme.fonts.body]
    asset_count = 0

    for slide in slides:
        is_cover = slide.kind in ("title", "closing")
        style = theme.cover.title if is_cover else content.title
        slide.title_size = title_size(slide.title, style, theme.fonts.heading)
        if is_cover:
            info = theme.cover.info
            slide.info_size = max(
                (
                    size
                    for size in range(11, info.size + 1)
                    if sum(
                        lines_needed(line, size, info.box[2], letter * 1.04) for line in slide.info
                    )
                    * size
                    * 1.2
                    <= info.box[3] * 72
                ),
                default=11,
            )

        if slide.kind == "points":
            column = slide.columns[0]
            few = theme.points == "auto" and len(column.points) <= AUTO_CARDS
            if theme.points == "cards" or few:
                lay_out_cards(slide, content.body, content.body_size, letter)
            else:
                texts = [point.text for point in column.points]
                column.box = content.body
                _, _, width, height = column.box
                column.size = fitting_size(texts, width, height, content.body_size, letter=letter)
                spread(column, width, height, letter)

        elif slide.kind == "columns":
            lay_out_columns(slide, theme, letter)

        elif slide.kind == "asset":
            lay_out_asset(slide, theme, asset_count, letter)
            asset_count += 1


def lay_out_columns(slide, theme: ResolvedTheme, letter: float) -> None:
    left, top, width, height = theme.content.body
    padding = CARD_PADDING if theme.column_cards else 0.0
    gap = CARD_GAP if theme.column_cards else 0.6
    column_width = (width - gap) / 2
    inner_width = column_width - 2 * padding
    room = height - 2 * padding - HEADING - 0.1
    contents = [[point.text for point in column.points] for column in slide.columns]
    size = min(
        fitting_size(texts, inner_width, room, theme.content.column_size, letter=letter)
        for texts in contents
    )
    for column in slide.columns:
        column.size = size
        spread(column, inner_width, room, letter)
    shared_gap = min(18, *(column.gap for column in slide.columns))
    if theme.column_cards:
        # Kartu setinggi isinya, supaya tidak ada separuh kartu yang kosong.
        tallest = max(
            text_height(texts, size, inner_width, letter) + shared_gap * len(texts) / 72
            for texts in contents
        )
        room = min(room, max(1.6, tallest + 0.25))
    for index, column in enumerate(slide.columns):
        column.gap = shared_gap
        x, y = left + index * (column_width + gap) + padding, top + padding
        column.heading_box = (x, y, inner_width, HEADING)
        column.box = (x, y + HEADING + 0.1, inner_width, room)
        if theme.column_cards:
            card_height = room + HEADING + 0.1 + 2 * padding
            slide.cards.append((x - padding, top, column_width, card_height))
