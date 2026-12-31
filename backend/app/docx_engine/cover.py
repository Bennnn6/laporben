"""Halaman sampul. Tiap jenis laporan punya urutan baris sendiri."""

import re
from typing import NamedTuple

from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Cm, Pt

from app.core.document import PreparedDocument
from app.core.runs import unmark, upper
from app.docx_engine.styles import PAGE_HEIGHT, page_margins, text_width
from app.schema import Identity, ProjectPayload

DOC_TYPES = {
    "praktikum": "Laporan Praktikum",
    "makalah": "Makalah",
    "tugas_besar": "Laporan Tugas Besar",
    "magang": "Laporan Magang",
}
LOGO_WIDTH, LOGO_HEIGHT, SMALL_LOGO_HEIGHT = 9.0, 5.0, 3.2
# Tinggi satu baris per pt ukuran huruf, dalam cm, pada spasi 1,15.
LINE_HEIGHT = {"times": 0.0449, "arial": 0.0467}
# Jarak di atas nama program studi lebih besar, supaya blok itu duduk di bawah halaman.
LAST_GAP = 1.6


class CoverText(NamedTuple):
    text: str
    size: int = 12
    bold: bool = False
    italic: bool = False
    apart: bool = False
    """Diberi jarak dari baris di atasnya, misalnya judul di bawah nama jenis laporan."""


Group = list[CoverText] | str


def purpose(identity: Identity) -> str:
    if not identity.course:
        return ""
    if identity.doc_type == "magang":
        return f"Dilaksanakan di {identity.course}"
    if identity.doc_type == "praktikum":
        return identity.course
    return f"Disusun untuk memenuhi tugas mata kuliah {identity.course}"


def program_name(program: str, prefix: str) -> str:
    """Awalan tidak diulang kalau pengguna sudah menulisnya."""
    if not program or untag(program).lower().startswith(("prodi", "program")):
        return program
    return f"{prefix} {program}"


def institution(identity: Identity, telkom: bool) -> list[CoverText]:
    program = identity.study_program
    if telkom:
        program = program_name(program, "Prodi")
    names = [program, identity.faculty, identity.university, identity.city]
    return [CoverText(name.upper(), 14, True) for name in names] + [
        CoverText(str(identity.year or ""), 14, True)
    ]


def author_lines(
    identity: Identity, number_label: str = "", separator: str = " / "
) -> list[CoverText]:
    """Satu penulis ditulis dua baris; kelompok ditulis satu baris per anggota.

    Pemisah tab membuat nama dan NIM tercetak sebagai dua kolom yang rata.
    """
    authors = identity.authors()
    class_line = CoverText(identity.class_label())
    if len(authors) > 1 or identity.is_capstone_document():
        columns = separator == "\t" and any(m.student_id for m in authors)
        rows = [
            separator.join([m.name, m.student_id] if columns or m.student_id else [m.name])
            for m in authors
        ]
        lines = [CoverText(row, 12, True) for row in rows]
        return [CoverText(identity.group_name), *lines, class_line]
    number = f"{number_label}{identity.student_id}" if identity.student_id else ""
    return [CoverText(identity.author, 12, True), CoverText(number, 12, True), class_line]


def person(label: str, name: str, number: str = "") -> list[CoverText]:
    if not name:
        return []
    return [
        CoverText(label),
        CoverText(name, 12, True),
        CoverText(f"NIP {number}" if number else ""),
    ]


def titles(identity: Identity, size: int = 16) -> list[CoverText]:
    english = upper(identity.title_en)
    return [
        CoverText(upper(identity.title), size, True),
        CoverText(f"({english})" if english else "", size - 2, True, True, True),
    ]


def general_cover(identity: Identity, telkom: bool) -> list[Group]:
    """Tugas besar, makalah, praktikum, dan magang di luar pedoman KP Telkom University."""
    supervisor = f"{identity.lecturer_role()}:"
    assistant = identity.assistant if identity.doc_type == "praktikum" else ""
    return [
        [
            CoverText((identity.doc_label or DOC_TYPES[identity.doc_type]).upper(), 14, True),
            CoverText(upper(identity.title), 16, True, apart=True),
        ],
        [CoverText(purpose(identity))],
        "logo",
        [CoverText("Disusun oleh:"), *author_lines(identity, separator="\t")],
        [*person(supervisor, identity.supervisor), *person("Asisten Praktikum:", assistant)],
        institution(identity, telkom),
    ]


def coursework_cover(identity: Identity) -> list[Group]:
    """Urutan sampul tugas besar mahasiswa Telkom University."""
    program = program_name(identity.study_program, "Program Studi")
    names = [program, identity.faculty, identity.university, str(identity.year or "")]
    authors = [line._replace(bold=False) for line in author_lines(identity, separator="\t")]
    return [
        [
            CoverText((identity.doc_label or "Tugas Besar").upper(), 14, True),
            CoverText(identity.course.upper(), 14, True),
            CoverText(upper(identity.title), 14, True, apart=True),
        ],
        "logo",
        [CoverText("Disusun oleh:", 12, True), *authors],
        person(f"{identity.lecturer_role()}:", identity.supervisor),
        [CoverText(name.upper(), 12, True) for name in names],
    ]


def internship_cover(identity: Identity) -> list[Group]:
    """Urutan Lampiran V Buku Panduan KP FTE Universitas Telkom 2022."""
    period = f"Periode {identity.period}" if identity.period else ""
    return [
        "logo",
        [
            CoverText("LAPORAN KERJA PRAKTIK", 14, True),
            CoverText(upper(identity.title), 16, True, apart=True),
        ],
        [CoverText(identity.course.upper(), 14, True), CoverText(period)],
        [CoverText("Oleh:"), *author_lines(identity, "NIM ")],
        person("Pembimbing Akademik:", identity.supervisor, identity.supervisor_id),
        institution(identity, telkom=True),
    ]


def capstone_cover(identity: Identity) -> list[Group]:
    """Urutan template dokumen CD dan buku Capstone FTE Universitas Telkom."""
    if identity.is_capstone_document():
        opening = [CoverText(f"DOKUMEN {identity.capstone_doc}", 14, True)]
    else:
        opening = [CoverText("BUKU TUGAS AKHIR", 14, True), CoverText("CAPSTONE DESIGN", 14, True)]
    return [
        opening,
        "logo",
        [CoverText(upper(identity.title), 14, True)],
        [CoverText("Oleh :"), *author_lines(identity)],
        institution(identity, telkom=True),
    ]


def thesis_cover(identity: Identity) -> list[Group]:
    """Urutan Format Buku Tugas Akhir FTE Universitas Telkom."""
    program = identity.study_program
    return [
        titles(identity),
        [
            CoverText((identity.doc_label or "Tugas Akhir").upper(), 14, True),
            CoverText(
                "Diajukan sebagai salah satu syarat kelulusan"
                if identity.doc_label
                else "Disusun sebagai syarat mata kuliah Tugas Akhir"
            ),
            CoverText(f"Program Studi {program}" if program else ""),
        ],
        [CoverText("Disusun oleh:"), *author_lines(identity)],
        "logo",
        institution(identity, telkom=False)[1:],
    ]


def cover_groups(payload: ProjectPayload, has_logo: bool) -> list[Group]:
    """Isi sampul per kelompok baris. Dipakai juga oleh pratinjau."""
    identity = payload.identity
    telkom = payload.format.guideline == "telkom"
    if payload.is_coursework():
        groups = coursework_cover(identity)
    elif identity.doc_type == "ta":
        groups = thesis_cover(identity)
    elif identity.doc_type == "capstone":
        groups = capstone_cover(identity)
    elif identity.doc_type == "magang" and telkom:
        groups = internship_cover(identity)
    else:
        groups = general_cover(identity, telkom)
    filled = []
    for group in groups:
        if group == "logo":
            filled += ["logo"] if has_logo else []
        elif lines := [line for line in group if line.text]:
            filled.append(lines)
    return filled


class CoverPart(NamedTuple):
    text: str
    field: str | None = None
    """Isian yang mencetak teks ini, misalnya "title" atau "members.0.name"."""
    caps: bool = False


# Huruf privat Unicode menandai asal teks. "x" ikut menjadi "X" kalau baris itu dikapitalkan.
TAG = re.compile("\ue000(.)(.)(.*?)\ue001", re.DOTALL)
FIRST_FIELD = 0xE100


def untag(text: str) -> str:
    return TAG.sub(r"\3", text)


def tagged_identity(identity: Identity) -> tuple[Identity, list[str]]:
    """Salinan identitas dengan isian bertanda. Yang kosong ikut supaya tempatnya terlihat."""
    fields: list[str] = []

    def tag(name: str, value) -> str:
        fields.append(name)
        return f"\ue000x{chr(FIRST_FIELD + len(fields) - 1)}{value or ''}\ue001"

    fixed = {"doc_type", "capstone_doc", "doc_label", "members", "logo", "footer_image"}
    values = {
        name: tag(name, getattr(identity, name))
        for name in Identity.model_fields
        if name not in fixed
    }
    members = [
        member.model_copy(
            update={
                "name": tag(f"members.{index}.name", member.name),
                "student_id": tag(f"members.{index}.student_id", member.student_id),
            }
        )
        for index, member in enumerate(identity.members)
    ]
    return identity.model_copy(update={**values, "members": members}), fields


def cover_parts(text: str, fields: list[str]) -> list[CoverPart]:
    parts, position = [], 0
    for match in TAG.finditer(text):
        parts.append(CoverPart(text[position : match.start()]))
        parts.append(CoverPart(match[3], fields[ord(match[2]) - FIRST_FIELD], match[1] == "X"))
        position = match.end()
    parts.append(CoverPart(text[position:]))
    return [part for part in parts if part.text or part.field]


def cover_template(payload: ProjectPayload) -> list[list[tuple[CoverText, list[CoverPart]]]]:
    """Sampul untuk pratinjau: semua tempat isian terlihat, dan tiap teks tahu isian asalnya."""
    identity, fields = tagged_identity(payload.identity)
    return [
        []
        if group == "logo"
        else [
            (line._replace(text=untag(line.text)), cover_parts(line.text, fields)) for line in group
        ]
        for group in cover_groups(payload.model_copy(update={"identity": identity}), True)
    ]


def align_columns(paragraph, group: list[CoverText], width: float) -> None:
    """Letakkan nama dan NIM di dua kolom yang bersama-sama berada di tengah halaman."""
    rows = [line.text.split("\t") for line in group if "\t" in line.text]
    names = max(len(name) for name, _ in rows) * 0.225 + 0.6
    numbers = max(len(number) for _, number in rows) * 0.212
    indent = max(0.0, (width - names - numbers) / 2)
    paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
    paragraph.paragraph_format.left_indent = Cm(indent)
    paragraph.paragraph_format.tab_stops.add_tab_stop(Cm(indent + names))


def add_cover(document, prepared: PreparedDocument) -> None:
    payload = prepared.payload
    groups = cover_groups(payload, bool(prepared.logo))
    width = text_width(payload.format)
    top, _, bottom, _ = page_margins(payload.format)
    line_height = LINE_HEIGHT[payload.format.font]

    def logo_size(height: float) -> tuple[float, float]:
        return prepared.logo.fit(min(LOGO_WIDTH, width), height)

    def height(group: Group, logo: float) -> float:
        if group == "logo":
            return logo_size(logo)[1] + 0.3
        rows = sum(
            (1 + int(len(unmark(line.text)) * line.size * 0.0225 / width)) * line.size * line_height
            for line in group
        )
        return rows + sum(0.45 for line in group[1:] if line.apart)

    def leftover(logo: float) -> float:
        used = sum(height(group, logo) for group in groups)
        return PAGE_HEIGHT - top - bottom - 1.0 - used

    logo_height = LOGO_HEIGHT if leftover(LOGO_HEIGHT) >= 5 else SMALL_LOGO_HEIGHT
    share = leftover(logo_height) / max(1, len(groups) - 2 + LAST_GAP)
    gap = max(0.4, share)

    for index, group in enumerate(groups):
        before = Cm(
            gap * (LAST_GAP if index == len(groups) - 1 and share > 0.4 else 1) if index else 0
        )
        if group == "logo":
            paragraph = document.add_paragraph(style="Sampul")
            picture = paragraph.add_run().add_picture(
                prepared.logo.stream(), width=Cm(logo_size(logo_height)[0])
            )
            picture._inline.docPr.set("descr", "Logo kampus")
            paragraph.paragraph_format.space_before = before
            continue
        for position, line in enumerate(group):
            paragraph = document.add_paragraph(style="Sampul")
            for part in prepared.runs(line.text):
                run = paragraph.add_run(part.text)
                run.font.size, run.font.bold = Pt(line.size), line.bold
                run.italic = line.italic or part.italic or None
            if "\t" in line.text:
                align_columns(paragraph, group, width)
            if position == 0:
                paragraph.paragraph_format.space_before = before
            elif line.apart:
                paragraph.paragraph_format.space_before = Pt(12)
