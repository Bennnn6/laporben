"""Penanda di dalam teks: [@sitasi], [#rujukan], *miring*."""

import re

from app.core.citations import CITATION, Bibliography
from app.core.numbering import AssetLabel
from app.core.runs import Run, italic_runs, runs_text

ASSET = re.compile(r"\[#([A-Za-z0-9_-]+)\]")
MISSING = "\x00"


def resolve(text: str, labels: dict[str, AssetLabel], bibliography: Bibliography) -> str:
    text = CITATION.sub(lambda m: bibliography.cite(m[1]) or MISSING, text)
    text = ASSET.sub(lambda m: labels[m[1]].text if m[1] in labels else MISSING, text)
    return re.sub(rf"\s*{MISSING}", "", text)


def parse_inline(text: str, labels: dict[str, AssetLabel], bibliography: Bibliography) -> list[Run]:
    return italic_runs(resolve(text, labels, bibliography))


def plain_text(text: str, labels: dict[str, AssetLabel], bibliography: Bibliography) -> str:
    return runs_text(parse_inline(text, labels, bibliography))
