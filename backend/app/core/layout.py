"""Menghitung posisi dan ukuran huruf setiap slide menurut desain yang dipilih."""

import math

from app.core.themes import Box, ResolvedTheme, TextStyle

LETTER_WIDTH = {"Calibri": 0.5, "Cambria": 0.53, "Arial": 0.55}
SIDE_TEXT = 3.9
GAP = 0.5
CARD_GAP = 0.3
CARD_PADDING = 0.28
HEADING = 0.5
SMALLEST_BODY = 14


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


def inset(box: Box, padding: float) -> Box:
    left, top, width, height = box
    return left + padding, top + padding, width - 2 * padding, height - 2 * padding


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


def split_asset(body: Box, side: str) -> tuple[Box, Box]:
    """Bagi area isi menjadi tempat gambar dan tempat poin."""
    left, top, width, height = body
    if side == "below":
        asset_height = height * 0.6
        text_top = top + asset_height + 0.2
        return (left, top, width, asset_height), (left, text_top, width, height * 0.4 - 0.2)
    asset_width = width - SIDE_TEXT - GAP
    if side == "left":
        return (left + SIDE_TEXT + GAP, top, asset_width, height), (left, top, SIDE_TEXT, height)
    return (left, top, asset_width, height), (left + asset_width + GAP, top, SIDE_TEXT, height)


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
            texts = [point.text for point in column.points]
            if theme.points == "cards":
                slide.cards = card_grid(len(texts), content.body)
                number = 0.55 if column.start else 0.0
                column.size = min(
                    fitting_size(
                        [text],
                        width - 2 * CARD_PADDING + 0.3,
                        height - 2 * CARD_PADDING - number,
                        content.body_size,
                        letter=letter,
                    )
                    for text, (_, _, width, height) in zip(texts, slide.cards, strict=True)
                )
            else:
                column.box = content.body
                _, _, width, height = column.box
                column.size = fitting_size(texts, width, height, content.body_size, letter=letter)

        elif slide.kind == "columns":
            left, top, width, height = content.body
            gap = CARD_GAP if theme.column_cards else 0.6
            column_width = (width - gap) / 2
            for index, column in enumerate(slide.columns):
                outer = (left + index * (column_width + gap), top, column_width, height)
                if theme.column_cards:
                    slide.cards.append(outer)
                    outer = inset(outer, CARD_PADDING)
                x, y, w, h = outer
                column.heading_box = (x, y, w, HEADING)
                column.box = (x, y + HEADING + 0.1, w, h - HEADING - 0.1)
                texts = [point.text for point in column.points]
                column.size = fitting_size(
                    texts, w, h - HEADING - 0.1, content.column_size, letter=letter
                )
            smallest = min(column.size for column in slide.columns)
            for column in slide.columns:
                column.size = smallest

        elif slide.kind == "asset":
            slide.asset_box = content.body
            if slide.columns:
                side = theme.asset_side
                if side == "alternate":
                    side = "left" if asset_count % 2 else "right"
                column = slide.columns[0]
                slide.asset_box, column.box = split_asset(content.body, side)
                _, _, width, height = column.box
                texts = [point.text for point in column.points]
                column.size = fitting_size(texts, width, height, 20, letter=letter)
            asset_count += 1
