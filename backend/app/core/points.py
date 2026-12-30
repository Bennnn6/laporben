"""Mengubah paragraf menjadi poin slide dengan memilih dan memendekkan kalimat asli."""

import re
from dataclasses import dataclass

from app.core.citations import CITATION, Bibliography
from app.core.inline import ASSET, plain_text
from app.core.numbering import AssetLabel
from app.schema import ListBlock, Paragraph, Section

COMFORTABLE = 110
MAXIMUM = 160

NEVER_ENDS_SENTENCE = re.compile(
    r"(?:\b(?:dkk|dr|drs|dra|prof|ir|no|hlm|gbr|tab|vs|yth|st|jl|al)|\b[A-Z])\.$", re.IGNORECASE
)
BOUNDARY = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9“\"'(\[*])")
CONNECTIVE = re.compile(
    r"^(?:oleh karena itu|oleh sebab itu|dengan demikian|selain itu|di samping itu|"
    r"berdasarkan hal tersebut|maka dari itu|kemudian|selanjutnya|adapun|"
    r"namun|akan tetapi|sementara itu|di sisi lain)\s*,\s*",
    re.IGNORECASE,
)
CLAUSE = re.compile(r",?\s+(?:sehingga|karena|agar|supaya|sedangkan)\s|,\s+(?:serta|dengan)\s|;\s")
CONDITION = re.compile(
    r"\b(?:kecuali|jika|apabila|bila|asalkan|selama|tetapi|tapi|namun|hanya|tidak|bukan|belum|"
    r"tanpa|meskipun|walaupun)\b",
    re.IGNORECASE,
)
SIGNAL = re.compile(
    r"\d|\b(?:hasil|menunjukkan|tujuan|bertujuan|disebabkan|meningkat|menurun|terbesar|"
    r"terkecil|tertinggi|terendah|kesimpulan|penting|utama)\b",
    re.IGNORECASE,
)


POINTING = re.compile(
    r"\b(?:tercantum|disajikan|ditampilkan|diperlihatkan|dirangkum|dilihat|terlihat|memuat|"
    r"menampilkan|menyajikan|merangkum|ditunjukkan)\b",
    re.IGNORECASE,
)
INSIDE_REFERENCE = re.compile(r"\s+(?:pada|di|dalam)\s+\[#[\w-]+\](?=\s+[a-z])")


@dataclass(frozen=True)
class Point:
    text: str
    block_id: str | None = None
    sentence: int | None = None


def split_sentences(text: str) -> list[str]:
    sentences: list[str] = []
    for line in filter(None, map(str.strip, text.splitlines())):
        current = ""
        for part in BOUNDARY.split(line):
            current = f"{current} {part}".strip()
            if not NEVER_ENDS_SENTENCE.search(current):
                sentences.append(current)
                current = ""
        if current:
            sentences.append(current)
    return sentences


def shorten(sentence: str) -> str:
    text = CONNECTIVE.sub("", " ".join(sentence.split())).rstrip(".;, ")
    if len(text) > COMFORTABLE:
        for match in reversed(list(CLAUSE.finditer(text))):
            tail_is_safe = not CONDITION.search(text[match.start() :])
            if 30 <= match.start() <= COMFORTABLE and tail_is_safe:
                text = text[: match.start()]
                break
    if len(text) > MAXIMUM:
        text = text[:MAXIMUM].rsplit(" ", 1)[0].rstrip(",;: ") + "…"
    return text[:1].upper() + text[1:]


def pick_points(
    section: Section,
    labels: dict[str, AssetLabel],
    bibliography: Bibliography,
    limit: int = 5,
    skip_blocks: frozenset[str] = frozenset(),
    beside_asset: bool = False,
) -> list[Point]:
    if section.slide_points is not None:
        return [Point(text) for text in section.slide_points if text.strip()]

    candidates: list[tuple[int, Point]] = []
    for block in section.blocks:
        if block.id in skip_blocks:
            continue
        if isinstance(block, Paragraph):
            texts, is_list = split_sentences(block.text), False
        elif isinstance(block, ListBlock):
            texts, is_list = block.items, True
        else:
            continue
        for index, raw in enumerate(texts):
            if beside_asset:
                # Gambar atau tabelnya sudah tampil di slide yang sama.
                if ASSET.search(raw) and POINTING.search(raw):
                    continue
                raw = INSIDE_REFERENCE.sub("", raw)
            clean = plain_text(CITATION.sub("", raw), labels, bibliography)
            short = shorten(re.sub(r"\s+([.,;:])", r"\1", clean))
            if not short:
                continue
            score = 3 if is_list else 2 * (index == 0) + bool(SIGNAL.search(clean))
            candidates.append((score, Point(short, block.id, index)))

    ranked = sorted(range(len(candidates)), key=lambda i: (-candidates[i][0], i))[:limit]
    return [candidates[i][1] for i in sorted(ranked)]
