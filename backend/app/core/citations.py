"""Sitasi dan daftar pustaka gaya IEEE dan APA 7."""

import re
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass

from app.core.runs import Run, italic_runs, unmark
from app.schema import Reference

YEAR = re.compile(r"\b(?:19|20)\d{2}\b")
CITATION = re.compile(r"\[@([A-Za-z0-9_-]+)\]")


@dataclass(frozen=True)
class Entry:
    key: str
    runs: list[Run]


@dataclass(frozen=True)
class Name:
    family: str
    initials: str


def parse_name(raw: str) -> Name:
    """Terima "Nama Depan Belakang" maupun "Belakang, Depan"."""
    if "," in raw:
        family, given = (part.strip() for part in raw.split(",", 1))
    else:
        *given_parts, family = raw.split()
        given = " ".join(given_parts)
    initials = " ".join(f"{part[0].upper()}." for part in re.split(r"[\s.]+", given) if part)
    return Name(family, initials)


def ordinal(number: str) -> str:
    if not number.isdigit():
        return number
    value = int(number)
    suffix = "th" if 10 <= value % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(value % 10, "th")
    return f"{value}{suffix}"


def dash(pages: str) -> str:
    return re.sub(r"\s*[-–]\s*", "–", pages)


def join_names(names: list[str], last: str) -> str:
    if len(names) <= 2:
        return f" {last} ".join(names)
    return f"{', '.join(names[:-1])}, {last} {names[-1]}"


def tidy(runs: list[Run]) -> list[Run]:
    return [run for run in runs if run.text]


def written_label(ref: Reference) -> tuple[str, str]:
    """Nama pertama dan tahun dari entri yang ditulis utuh, untuk sitasi APA."""
    text = unmark(ref.text)
    year = YEAR.search(text)
    return re.split(r"[,.(]", text, maxsplit=1)[0].strip(), year[0] if year else ""


def ieee_entry(ref: Reference) -> list[Run]:
    if ref.type == "manual":
        return italic_runs(ref.text)
    names = [parse_name(author) for author in ref.authors]
    who = join_names([f"{n.initials} {n.family}".strip() for n in names], "and")
    who = who or ref.organization
    lead = f"{who}, " if who else ""
    title = ref.title.rstrip(".")
    web = f" [Online]. Available: {ref.url}" if ref.url else ""

    if ref.type == "book":
        edition = f", {ordinal(ref.edition)} ed" if ref.edition else ""
        tail = ", ".join(part for part in (ref.container, ref.year) if part)
        return tidy(
            [Run(lead), Run(title, True), Run(f"{edition}. {tail}".rstrip(". ") + "." + web)]
        )

    if ref.type == "website":
        source = f" {ref.container}," if ref.container else ""
        year = f" {ref.year}." if ref.year else ""
        body = f"{lead}“{title},”{source}{year}".rstrip(",") + web
        accessed = f" (accessed {ref.accessed})" if ref.accessed else ""
        return [Run(body + accessed + ("" if (body + accessed).endswith(".") else "."))]

    details = [
        f"vol. {ref.volume}" if ref.volume else "",
        f"no. {ref.issue}" if ref.issue else "",
        f"pp. {dash(ref.pages)}" if ref.pages else "",
        ref.year,
    ]
    rest = "".join(f", {part}" for part in details if part)
    opening = f"{lead}“{title},” " + ("in " if ref.type == "conference" else "")
    return tidy(
        [
            Run(opening),
            Run(ref.container, True),
            Run(rest.lstrip(", ") if not ref.container else rest),
            Run("." + web),
        ]
    )


def apa_entry(ref: Reference, year: str) -> list[Run]:
    if ref.type == "manual":
        return italic_runs(ref.text)
    names = [parse_name(author) for author in ref.authors]
    listed = [f"{n.family}, {n.initials}".rstrip(", ") for n in names]
    who = f"{', '.join(listed[:-1])}, & {listed[-1]}" if len(listed) > 1 else "".join(listed)
    who = who or ref.organization
    title = ref.title.rstrip(".")
    link = f" {ref.url}" if ref.url else ""
    stop = "" if who.endswith(".") else "."
    head = [Run(f"{who}{stop} ({year}). ")] if who else []
    no_author_year = "" if who else f" ({year})"

    if ref.type == "journal":
        volume = f", {ref.volume}" if ref.volume else ""
        issue = f"({ref.issue})" if ref.issue else ""
        pages = f", {dash(ref.pages)}" if ref.pages else ""
        return tidy(
            [
                *head,
                Run(f"{title}{no_author_year}. "),
                Run(ref.container + volume, True),
                Run(f"{issue}{pages}.{link}"),
            ]
        )
    if ref.type == "conference":
        pages = f" (pp. {dash(ref.pages)})" if ref.pages else ""
        return tidy(
            [
                *head,
                Run(f"{title}{no_author_year}. In "),
                Run(ref.container, True),
                Run(f"{pages}.{link}"),
            ]
        )
    edition = f" ({ordinal(ref.edition)} ed.)" if ref.edition else ""
    container = f" {ref.container}." if ref.container else ""
    return tidy(
        [
            *head,
            Run(title, True),
            Run(f"{edition}{no_author_year}.{container}{link}"),
        ]
    )


class Bibliography:
    """Satu tempat untuk label sitasi dan urutan daftar pustaka."""

    def __init__(self, references: list[Reference], style: str, texts: Iterable[str]):
        self.style = style
        by_key = {ref.key: ref for ref in references}
        self._labels: dict[str, str] = {}

        if style == "ieee":
            cited = dict.fromkeys(
                key for text in texts for key in CITATION.findall(text) if key in by_key
            )
            order = [*cited, *(key for key in by_key if key not in cited)]
            for number, key in enumerate(order, start=1):
                self._labels[key] = f"[{number}]"
            self.entries = [Entry(key, ieee_entry(by_key[key])) for key in order]
            return

        ordered = sorted(references, key=self._sort_key)
        groups: dict[tuple[str, str], list[Reference]] = defaultdict(list)
        for ref in ordered:
            groups[(self._short_author(ref), self._year(ref))].append(ref)
        years: dict[str, str] = {}
        for (_, year), members in groups.items():
            for index, ref in enumerate(members):
                letter = chr(ord("a") + index) if len(members) > 1 and index < 26 else ""
                base = year or "t.t."
                years[ref.key] = f"{base}{letter}"
        for ref in ordered:
            self._labels[ref.key] = f"({self._short_author(ref)}, {years[ref.key]})"
        self.entries = [Entry(ref.key, apa_entry(ref, years[ref.key])) for ref in ordered]

    @staticmethod
    def _year(ref: Reference) -> str:
        return written_label(ref)[1] if ref.type == "manual" else ref.year

    @staticmethod
    def _short_author(ref: Reference) -> str:
        if ref.type == "manual":
            return written_label(ref)[0]
        families = [parse_name(author).family for author in ref.authors]
        if not families:
            return ref.organization or f"“{ref.title}”"
        if len(families) <= 2:
            return " & ".join(families)
        return f"{families[0]} et al."

    @staticmethod
    def _sort_key(ref: Reference) -> tuple[str, str, str]:
        if ref.type == "manual":
            return (unmark(ref.text).lower(), "", "")
        names = " ".join(f"{name.family} {name.initials}" for name in map(parse_name, ref.authors))
        return ((names or ref.organization or ref.title).lower(), ref.year, ref.title.lower())

    def cite(self, key: str) -> str | None:
        return self._labels.get(key)
