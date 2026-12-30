"""Penanda di dalam teks: [@sitasi], [#rujukan], *miring*."""

import re

from app.core.citations import CITATION, Bibliography
from app.core.numbering import AssetLabel
from app.core.runs import Run, runs_text

ASSET = re.compile(r"\[#([A-Za-z0-9_-]+)\]")
ITALIC = re.compile(r"(?<![\w*])\*(\S(?:[^*\n]*\S)?)\*(?![\w*])")
MISSING = "\x00"


def resolve(text: str, labels: dict[str, AssetLabel], bibliography: Bibliography) -> str:
    text = CITATION.sub(lambda m: bibliography.cite(m[1]) or MISSING, text)
    text = ASSET.sub(lambda m: labels[m[1]].text if m[1] in labels else MISSING, text)
    return re.sub(rf"\s*{MISSING}", "", text)


def parse_inline(text: str, labels: dict[str, AssetLabel], bibliography: Bibliography) -> list[Run]:
    text = resolve(text, labels, bibliography)
    runs: list[Run] = []
    position = 0
    for match in ITALIC.finditer(text):
        runs.append(Run(text[position : match.start()]))
        runs.append(Run(match[1], italic=True))
        position = match.end()
    runs.append(Run(text[position:]))
    return [run for run in runs if run.text]


def plain_text(text: str, labels: dict[str, AssetLabel], bibliography: Bibliography) -> str:
    return runs_text(parse_inline(text, labels, bibliography))
