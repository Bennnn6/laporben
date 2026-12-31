"""ProjectPayload: satu sumber data untuk laporan Word dan slide PowerPoint."""

import re
from collections import Counter
from typing import Annotated, Any, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

Id = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_-]{1,40}$")]
Line = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)]
Passage = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2_000)]
"""Sel tabel, rumus, dan entri pustaka yang ditulis utuh."""
LongText = Annotated[str, StringConstraints(max_length=20_000)]
DataUrl = Annotated[str, StringConstraints(max_length=6_000_000)]


MAX_BLOCKS = 3_000

BREAKS = re.compile(r"[\x0b\x0c]")
UNPRINTABLE = re.compile(r"[\x00-\x08\x0e-\x1f\ud800-\udfff\ufffe\uffff]")


def printable(value: Any) -> Any:
    """Buang karakter yang ditolak XML. Biasanya terbawa saat menyalin teks dari PDF."""
    if isinstance(value, str):
        return UNPRINTABLE.sub("", BREAKS.sub(" ", value))
    if isinstance(value, list):
        return [printable(item) for item in value]
    return value


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid")

    @model_validator(mode="before")
    @classmethod
    def drop_unprintable(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data
        return {name: printable(value) for name, value in data.items()}


class Member(Model):
    name: Line = ""
    student_id: Line = ""


class Identity(Model):
    title: Line = ""
    title_en: Line = ""
    doc_type: Literal["praktikum", "makalah", "tugas_besar", "capstone", "magang", "ta"] = (
        "praktikum"
    )
    capstone_doc: Literal["CD-1", "CD-2", "CD-3", "CD-4", "CD-5", "buku"] = "CD-1"
    doc_label: Line = ""
    """Nama laporan di sampul, misalnya "Proposal Kegiatan". Kosong berarti nama bawaan jenisnya."""
    course: Line = ""
    author: Line = ""
    student_id: Line = ""
    members: list[Member] = Field(default=[], max_length=9)
    """Anggota selain penulis pertama."""
    group_name: Line = ""
    class_name: Line = ""
    study_program: Line = ""
    faculty: Line = ""
    university: Line = ""
    supervisor: Line = ""
    supervisor_id: Line = ""
    supervisor_2: Line = ""
    supervisor_2_id: Line = ""
    assistant: Line = ""
    city: Line = ""
    field_supervisor: Line = ""
    field_supervisor_id: Line = ""
    period: Line = ""
    year: int | None = Field(default=None, ge=1990, le=2100)
    logo: DataUrl | None = None
    footer_image: DataUrl | None = None
    """Gambar selebar halaman di bagian bawah, misalnya kaki surat kampus."""
    approved_on: Line = ""

    def authors(self) -> list[Member]:
        """Penulis pertama dan anggota kelompok yang namanya terisi. TA selalu satu orang."""
        first = Member(name=self.author, student_id=self.student_id)
        if self.doc_type == "ta":
            return [first] if first.name else []
        return [member for member in [first, *self.members] if member.name]

    def lecturer_role(self) -> str:
        """Kegiatan dan proposal didampingi pembimbing, tugas kuliah dinilai pengampu."""
        guided = ("kegiatan", "masyarakat", "kreativitas", "tugas akhir")
        label = self.doc_label.lower()
        is_guided = self.doc_type == "magang" or any(word in label for word in guided)
        return "Dosen Pembimbing" if is_guided else "Dosen Pengampu"

    def is_capstone_document(self) -> bool:
        """Dokumen CD-1 sampai CD-5. Buku Capstone disusun seperti buku TA."""
        return self.doc_type == "capstone" and self.capstone_doc != "buku"

    def is_thesis_book(self) -> bool:
        return self.doc_type == "ta" or self.doc_type == "capstone" and self.capstone_doc == "buku"

    def class_label(self) -> str:
        """Kelas hanya dicetak untuk tugas kuliah."""
        coursework = self.doc_type in ("praktikum", "makalah", "tugas_besar")
        return f"Kelas {self.class_name}" if coursework and self.class_name else ""


class ReportFormat(Model):
    guideline: Literal["umum", "telkom"] = "umum"
    page_number: Literal["bawah", "kanan_atas"] = "bawah"
    chapter_style: Literal["bab", "bab_angka", "angka"] = "bab"
    """BAB I, BAB 1, atau 1 tanpa ganti halaman."""
    margin: Literal["4-3-3-3", "3-3-3-3", "2.54"] = "4-3-3-3"
    font: Literal["times", "arial"] = "times"
    spacing: Literal[1.15, 1.5] = 1.5
    citation_style: Literal["ieee", "apa"] = "ieee"


class Revision(Model):
    version: Line = ""
    date: Line = ""
    note: Line = ""
    fix: Line = ""
    pages: Line = ""


class FrontMatter(Model):
    """Halaman sebelum Bab I. Teks kosong berarti halamannya tidak dibuat."""

    approval: bool = False
    originality: bool = False
    abstract: LongText = ""
    keywords: Line = ""
    abstract_en: LongText = ""
    keywords_en: Line = ""
    preface: LongText = ""
    thanks: LongText = ""
    contents: bool = True
    revisions: list[Revision] = Field(default=[], max_length=20)
    list_of_figures: bool = False
    list_of_tables: bool = False


class SlideDesign(Model):
    enabled: bool = True
    theme: Literal["akademik", "panel", "jurnal", "malam", "kartu", "poster", "kampus"] = "akademik"
    accent: Annotated[str, StringConstraints(pattern=r"^#[0-9A-Fa-f]{6}$")] | None = None


class Paragraph(Model):
    type: Literal["paragraph"]
    id: Id
    text: LongText = ""


class ListBlock(Model):
    type: Literal["list"]
    id: Id
    items: list[LongText] = Field(default=[], max_length=50)
    ordered: bool = True


class Figure(Model):
    type: Literal["figure"]
    id: Id
    caption: Line = ""
    source: Line = ""
    image: DataUrl | None = None
    drawing: LongText | None = None
    """Isian grafik atau diagram buatan LaporBen, supaya gambarnya bisa diubah lagi di web."""


class Table(Model):
    type: Literal["table"]
    id: Id
    caption: Line = ""
    source: Line = ""
    headers: list[Passage] = Field(default=[], max_length=12)
    rows: list[Annotated[list[Passage], Field(max_length=12)]] = Field(default=[], max_length=200)

    @model_validator(mode="after")
    def pad_columns(self):
        width = max([len(self.headers), *(len(row) for row in self.rows)])
        self.headers = self.headers + [""] * (width - len(self.headers))
        self.rows = [row + [""] * (width - len(row)) for row in self.rows]
        return self


class Equation(Model):
    type: Literal["equation"]
    id: Id
    text: Passage = ""
    numbered: bool = True


Block = Annotated[Paragraph | ListBlock | Figure | Table | Equation, Field(discriminator="type")]


class Section(Model):
    id: Id
    title: Line = ""
    level: Literal[2, 3] = 2
    role: Literal["background", "problem", "objective", "conclusion", "suggestion", "body"] = "body"
    blocks: list[Block] = Field(default=[], max_length=300)
    slide_points: list[Line] | None = Field(default=None, max_length=30)


class Chapter(Model):
    id: Id
    role: Literal["intro", "theory", "method", "result", "closing", "appendix", "other"] = "other"
    title: Line = ""
    in_slides: bool = True
    sections: list[Section] = Field(default=[], max_length=60)


class Reference(Model):
    key: Id
    type: Literal["book", "journal", "conference", "website", "manual"] = "book"
    text: Passage = ""
    """Entri lengkap untuk jenis manual, dicetak apa adanya."""
    authors: list[Line] = Field(default=[], max_length=20)
    organization: Line = ""
    year: Line = ""
    title: Line = ""
    container: Line = ""
    edition: Line = ""
    volume: Line = ""
    issue: Line = ""
    pages: Line = ""
    url: Line = ""
    accessed: Line = ""

    @field_validator("authors")
    @classmethod
    def drop_empty_authors(cls, authors: list[str]) -> list[str]:
        return [author for author in authors if author]


class ProjectPayload(Model):
    identity: Identity
    format: ReportFormat = ReportFormat()
    front_matter: FrontMatter = FrontMatter()
    slides: SlideDesign = SlideDesign()
    chapters: list[Chapter] = Field(min_length=1, max_length=20)
    references: list[Reference] = Field(default=[], max_length=100)

    @model_validator(mode="after")
    def unique_ids(self):
        blocks = [b.id for c in self.chapters for s in c.sections for b in s.blocks]
        if len(blocks) > MAX_BLOCKS:
            raise ValueError(f"Laporan terlalu panjang, maksimal {MAX_BLOCKS} paragraf dan gambar")
        sections = [s.id for c in self.chapters for s in c.sections]
        for ids in (blocks, sections, [r.key for r in self.references]):
            for id_, count in Counter(ids).items():
                if count > 1:
                    raise ValueError(f"ID “{id_}” dipakai lebih dari sekali")
        return self

    def texts(self) -> list[str]:
        """Semua teks yang bisa berisi sitasi, sesuai urutan baca."""
        found: list[str] = []
        for chapter in self.chapters:
            for section in chapter.sections:
                for block in section.blocks:
                    if isinstance(block, Paragraph):
                        found.append(block.text)
                    elif isinstance(block, ListBlock):
                        found.extend(block.items)
                    elif isinstance(block, Figure | Table):
                        found.append(block.caption)
                        if isinstance(block, Table):
                            for row in [block.headers, *block.rows]:
                                found.extend(row)
                        found.append(block.source)
        return found

    def is_coursework(self) -> bool:
        """Tugas besar Telkom memakai tata letak laporan kuliah, bukan pedoman buku fakultas."""
        return self.format.guideline == "telkom" and self.identity.doc_type == "tugas_besar"
