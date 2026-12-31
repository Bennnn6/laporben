"""Menyusun alur slide. Dipakai oleh pratinjau dan generator PowerPoint."""

import itertools
import math
from typing import Literal

from pydantic import BaseModel

from app.core.document import make_bibliography
from app.core.inline import ASSET, plain_text
from app.core.layout import lay_out
from app.core.numbering import number_assets
from app.core.points import Point, pick_points
from app.core.runs import unmark
from app.core.tables import SlideTable, make_table
from app.core.themes import Box, resolve_theme
from app.schema import Figure, ListBlock, Paragraph, ProjectPayload, Section, Table

POINTS_PER_SLIDE = 5
MAX_AUTO_POINTS = 15
ASSET_POINTS = 3
MAX_AGENDA = 7
NO_BOX: Box = (0, 0, 0, 0)
PAIRS = {"problem": "objective", "conclusion": "suggestion"}


class SlidePoint(BaseModel):
    text: str
    block_id: str | None = None
    sentence: int | None = None


class SlideColumn(BaseModel):
    heading: str = ""
    points: list[SlidePoint]
    start: int | None = None
    """Nomor poin pertama kalau isinya daftar bernomor."""
    box: Box = NO_BOX
    heading_box: Box = NO_BOX
    size: int = 0
    gap: int = 10
    """Jarak antarpoin dalam pt."""


class Slide(BaseModel):
    kind: Literal["title", "points", "columns", "asset", "closing"]
    title: str
    columns: list[SlideColumn] = []
    asset_id: str | None = None
    caption: str = ""
    notes: str = ""
    title_size: int = 0
    info: list[str] = []
    """Baris identitas di slide judul dan penutup. Baris pertama dicetak tebal."""
    info_size: int = 0
    asset_box: Box = NO_BOX
    cards: list[Box] = []
    card_rows: bool = False
    """Kartu ditumpuk selebar slide, nomornya di sebelah kiri."""
    table: SlideTable | None = None


def even_chunks(items: list, size: int) -> list[list]:
    count = math.ceil(len(items) / size)
    base, extra = divmod(len(items), count) if count else (0, 0)
    chunks, start = [], 0
    for index in range(count):
        end = start + base + (index < extra)
        chunks.append(items[start:end])
        start = end
    return chunks


class SlideBuilder:
    def __init__(self, payload: ProjectPayload):
        self.payload = payload
        self.labels = number_assets(payload)
        self.bibliography = make_bibliography(payload)

    def plain(self, text: str) -> str:
        return plain_text(text, self.labels, self.bibliography)

    def block_text(self, block) -> str:
        if isinstance(block, Paragraph):
            return self.plain(block.text).strip()
        if isinstance(block, ListBlock):
            items = [self.plain(item).strip() for item in block.items if item.strip()]
            return "\n".join(
                f"{n}. {item}" if block.ordered else f"- {item}"
                for n, item in enumerate(items, start=1)
            )
        return ""

    def points(
        self, section: Section, limit: int, skip=frozenset(), beside_asset=False
    ) -> list[SlidePoint]:
        found: list[Point] = pick_points(
            section, self.labels, self.bibliography, limit, skip, beside_asset
        )
        return [SlidePoint(text=p.text, block_id=p.block_id, sentence=p.sentence) for p in found]

    @staticmethod
    def limit(section: Section) -> int:
        """Satu poin per paragraf, dan semua butir daftar ikut tampil."""
        wanted = sum(
            1 if isinstance(block, Paragraph) else len(block.items)
            for block in section.blocks
            if isinstance(block, Paragraph | ListBlock)
        )
        return min(MAX_AUTO_POINTS, max(POINTS_PER_SLIDE, wanted))

    @staticmethod
    def first_number(section: Section, points: list[SlidePoint]) -> int | None:
        ordered = {b.id for b in section.blocks if isinstance(b, ListBlock) and b.ordered}
        sources = {point.block_id for point in points}
        return 1 if len(sources) == 1 and sources <= ordered else None

    def has_picture(self, block) -> bool:
        if isinstance(block, Figure):
            return bool(block.image)
        return isinstance(block, Table) and any(any(row) for row in block.rows)

    def asset_context(self, section: Section) -> dict[str, list]:
        """Pasangkan tiap gambar/tabel dengan paragraf yang pertama kali merujuknya."""
        context = {b.id: [] for b in section.blocks if self.has_picture(b)}
        for block in section.blocks:
            if isinstance(block, Paragraph):
                target = next((id_ for id_ in ASSET.findall(block.text) if id_ in context), None)
                if target:
                    context[target].append(block)
        return context

    def section_slides(self, section: Section, fallback_title: str) -> list[Slide]:
        title = section.title or fallback_title
        context = self.asset_context(section)
        claimed = {b.id for blocks in context.values() for b in blocks}
        skip = frozenset() if section.slide_points is not None else frozenset(claimed)
        points = self.points(section, self.limit(section), skip)
        number = self.first_number(section, points)
        chunks = even_chunks(points, POINTS_PER_SLIDE)
        remaining = [b for b in section.blocks if b.id not in claimed and self.block_text(b)]

        slides = []
        for index, (chunk, notes) in enumerate(
            zip(chunks, self.split_notes(chunks, remaining), strict=True)
        ):
            suffix = " (lanjutan)" if index else ""
            slides.append(
                Slide(
                    kind="points",
                    title=title + suffix,
                    columns=[SlideColumn(points=chunk, start=number)],
                    notes=notes or "Lanjutkan penjelasan dari slide sebelumnya.",
                )
            )
            number = number + len(chunk) if number else None
        return slides + self.asset_slides(section, title, context)

    def split_notes(self, chunks: list[list[SlidePoint]], blocks: list) -> list[str]:
        """Tiap paragraf masuk ke catatan slide tempat poin pertamanya muncul."""
        home: dict[str, int] = {}
        for index, chunk in enumerate(chunks):
            for point in chunk:
                if point.block_id:
                    home.setdefault(point.block_id, index)
        notes: list[list[str]] = [[] for _ in chunks]
        current = 0
        for block in blocks:
            current = home.get(block.id, current)
            if notes:
                notes[current].append(self.block_text(block))
        return ["\n\n".join(parts) for parts in notes]

    def asset_slides(self, section: Section, title: str, context: dict) -> list[Slide]:
        slides = []
        for block in section.blocks:
            if block.id not in context:
                continue
            nearby = context[block.id]
            points = []
            if nearby and section.slide_points is None:
                points = self.points(
                    section.model_copy(update={"blocks": nearby}), ASSET_POINTS, beside_asset=True
                )
            caption = f"{self.labels[block.id].text} {self.plain(block.caption)}".strip()
            table = None
            if isinstance(block, Table):
                table, note = make_table(block, self.plain)
                caption += note
            slides.append(
                Slide(
                    kind="asset",
                    table=table,
                    title=title,
                    columns=[SlideColumn(points=points)] if points else [],
                    asset_id=block.id,
                    caption=caption,
                    notes="\n\n".join(self.block_text(b) for b in nearby) or f"Jelaskan {title}.",
                )
            )
        return slides

    def pair_slides(self, first: Section, second: Section) -> list[Slide] | None:
        """Dua bagian pendek digabung dalam satu slide dua kolom."""
        columns = [self.points(s, self.limit(s)) for s in (first, second)]
        if not all(0 < len(points) <= POINTS_PER_SLIDE for points in columns):
            return None
        notes = "\n\n".join(
            f"{s.title}\n" + "\n\n".join(filter(None, map(self.block_text, s.blocks)))
            for s in (first, second)
        )
        combined = Slide(
            kind="columns",
            title=f"{first.title} dan {second.title}",
            columns=[
                SlideColumn(heading=s.title, points=points, start=self.first_number(s, points))
                for s, points in zip((first, second), columns, strict=True)
            ],
            notes=notes,
        )
        assets = []
        for section in (first, second):
            context = {b.id: [] for b in section.blocks if self.has_picture(b)}
            assets += self.asset_slides(section, section.title, context)
        return [combined, *assets]

    @staticmethod
    def children(sections: list[Section], index: int) -> list[Section]:
        """Sub-subbab yang langsung mengikuti subbab ini."""
        if sections[index].level == 3:
            return []
        following = itertools.takewhile(lambda s: s.level == 3, sections[index + 1 :])
        return list(following)

    def family_slide(self, parent: Section, children: list[Section]) -> Slide | None:
        """Subbab dengan dua sub-subbab pendek cukup satu slide dua kolom."""
        family = [parent, *children]
        has_picture = any(self.has_picture(b) for s in family for b in s.blocks)
        if len(children) != 2 or has_picture or parent.slide_points is not None:
            return None
        if len(self.points(parent, POINTS_PER_SLIDE)) > 1:
            return None
        columns = [self.points(s, self.limit(s)) for s in children]
        if not all(0 < len(points) <= POINTS_PER_SLIDE for points in columns):
            return None
        return Slide(
            kind="columns",
            title=parent.title,
            columns=[
                SlideColumn(heading=s.title, points=points, start=self.first_number(s, points))
                for s, points in zip(children, columns, strict=True)
            ],
            notes="\n\n".join(
                "\n\n".join(filter(None, [s.title, *map(self.block_text, s.blocks)]))
                for s in family
            ),
        )

    def chapter_slides(self, chapter) -> list[Slide]:
        slides: list[Slide] = []
        used: set[str] = set()
        for index, section in enumerate(chapter.sections):
            if section.id in used:
                continue
            children = self.children(chapter.sections, index)
            family = self.family_slide(section, children)
            if family:
                used.update(child.id for child in children)
                slides.append(family)
                continue
            partner = next(
                (
                    s
                    for s in chapter.sections
                    if s.role == PAIRS.get(section.role) and s.id not in used
                ),
                None,
            )
            pair = self.pair_slides(section, partner) if partner else None
            if pair:
                used.update({section.id, partner.id})
                slides += pair
            else:
                slides += self.section_slides(section, chapter.title)
        return slides

    def people(self) -> list[str]:
        """Nama kelompok dan anggotanya. Lebih dari empat orang digabung dalam satu baris."""
        identity = self.payload.identity
        authors = identity.authors()
        names = [" / ".join(filter(None, [m.name, m.student_id])) for m in authors]
        if len(names) > 4:
            names = [", ".join(member.name for member in authors)]
        group = identity.group_name if len(authors) > 1 else ""
        label = identity.class_label()
        opening = f"{group}, {label}" if group and label else group or label
        return ([opening] if opening and len(authors) > 1 else []) + names

    def introduction(self) -> list[str]:
        identity = self.payload.identity
        place = [identity.study_program, identity.faculty, identity.university]
        if len(identity.authors()) > 1:
            place = [place[0], ", ".join(filter(None, place[1:]))]
        return [line for line in [*self.people(), *place, str(identity.year or "")] if line]

    def build(self) -> list[Slide]:
        title = unmark(self.payload.identity.title) or "Judul belum diisi"
        opening = Slide(
            kind="title",
            title=title,
            info=self.introduction(),
            notes=f"Buka dengan salam dan perkenalan singkat, lalu sebutkan judul: {title}.",
        )
        chapters = [
            (chapter.title, self.chapter_slides(chapter))
            for chapter in self.payload.chapters
            if chapter.in_slides and chapter.role != "appendix"
        ]
        chapters = [(name, slides) for name, slides in chapters if slides]
        agenda = []
        if 3 <= len(chapters) <= MAX_AGENDA:
            points = [SlidePoint(text=name) for name, _ in chapters]
            agenda.append(
                Slide(
                    kind="points",
                    title="Isi Presentasi",
                    columns=[SlideColumn(points=points, start=1)],
                    notes="Sebutkan urutan pembahasan secara singkat.",
                )
            )
        content = [*agenda, *(slide for _, slides in chapters for slide in slides)]
        people = self.people()
        closing = Slide(
            kind="closing",
            title="Terima kasih",
            info=people[:1] if self.payload.identity.group_name else people,
            notes="Ucapkan terima kasih kepada dosen dan audiens, lalu buka sesi tanya jawab.",
        )
        return [opening, *content, closing]


def build_slides(payload: ProjectPayload) -> list[Slide]:
    slides = SlideBuilder(payload).build()
    lay_out(slides, resolve_theme(payload.slides))
    return slides
