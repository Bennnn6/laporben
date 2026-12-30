import re
from dataclasses import dataclass

KEEP_CASE = re.compile(r"\b(?:[kMGT]?Hz|dB[a-z]*|[kMGT]?bps|[kMG]?W|IoT|pH|mAh?|[km]m)\b")


@dataclass(frozen=True)
class Run:
    text: str
    italic: bool = False


def runs_text(runs: list[Run]) -> str:
    return "".join(run.text for run in runs)


def is_number(text: str) -> bool:
    return text.strip("-+−%° ").replace(",", "").replace(".", "").isdigit()


def is_numeric_column(cells: list[str]) -> bool:
    """Kolom angka diratakan tengah. Sel kosong diabaikan."""
    filled = [cell for cell in cells if cell]
    return bool(filled) and all(map(is_number, filled))


def upper(text: str) -> str:
    """Huruf besar untuk judul, tetapi satuan seperti GHz dan dBm tetap benar."""
    kept = iter(KEEP_CASE.findall(text))
    return "".join(
        part.upper() if index % 2 == 0 else next(kept)
        for index, part in enumerate(re.split(f"({KEEP_CASE.pattern})", text))
    )
