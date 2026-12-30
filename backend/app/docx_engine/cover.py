"""Halaman sampul. Tiap jenis laporan punya urutan baris sendiri."""

from typing import NamedTuple

from docx.shared import Cm, Pt

from app.core.document import PreparedDocument
from app.core.runs import upper
from app.docx_engine.styles import PAGE_HEIGHT, page_margins, text_width
from app.schema import Identity, ProjectPayload

DOC_TYPES = {
    "praktikum": "Laporan Praktikum",
    "makalah": "Makalah",
    "tugas_besar": "Laporan Tugas Besar",
    "magang": "Laporan Magang",
}
LOGO_WIDTH, LOGO_HEIGHT, SMALL_LOGO_HEIGHT = 9.0, 4.2, 3.0


class CoverText(NamedTuple):
    text: str
    size: int = 12
    bold: bool = False
    italic: bool = False


Group = list[CoverText] | str


def purpose(identity: Identity) -> str:
    if not identity.course:
        return ""
    if identity.doc_type == "magang":
        return f"Dilaksanakan di {identity.course}"
    if identity.doc_type == "praktikum":
        return identity.course
    return f"Disusun untuk memenuhi tugas mata kuliah {identity.course}"


def institution(identity: Identity, telkom: bool) -> list[CoverText]:
    program = identity.study_program
    if telkom and program and not program.lower().startswith(("prodi", "program")):
        program = f"Prodi {program}"
    names = [program, identity.faculty, identity.university, identity.city]
    return [CoverText(name.upper(), 14, True) for name in names] + [
        CoverText(str(identity.year or ""), 14, True)
    ]


def author_lines(identity: Identity, number_label: str = "") -> list[CoverText]:
    """Satu penulis ditulis dua baris; kelompok ditulis satu baris per anggota."""
    authors = identity.authors()
    class_line = CoverText(identity.class_label())
    if len(authors) > 1 or identity.is_capstone_document():
        rows = [" / ".join(filter(None, [m.name, m.student_id])) for m in authors]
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
        CoverText(f"({english})" if english else "", size - 2, True, True),
    ]


def general_cover(identity: Identity, telkom: bool) -> list[Group]:
    """Tugas besar, makalah, praktikum, dan magang di luar pedoman KP Telkom University."""
    supervisor = "Dosen Pembimbing:" if identity.doc_type == "magang" else "Dosen Pengampu:"
    assistant = identity.assistant if identity.doc_type == "praktikum" else ""
    return [
        [
            CoverText(DOC_TYPES[identity.doc_type].upper(), 14, True),
            CoverText(upper(identity.title), 16, True),
        ],
        [CoverText(purpose(identity))],
        "logo",
        [CoverText("Disusun oleh:"), *author_lines(identity)],
        [*person(supervisor, identity.supervisor), *person("Asisten Praktikum:", assistant)],
        institution(identity, telkom),
    ]


def internship_cover(identity: Identity) -> list[Group]:
    """Urutan Lampiran V Buku Panduan KP FTE Universitas Telkom 2022."""
    period = f"Periode {identity.period}" if identity.period else ""
    return [
        "logo",
        [
            CoverText("LAPORAN KERJA PRAKTIK", 14, True),
            CoverText(upper(identity.title), 16, True),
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
            CoverText("TUGAS AKHIR", 14, True),
            CoverText("Disusun sebagai syarat mata kuliah Tugas Akhir"),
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
    if identity.doc_type == "ta":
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


def spaced_line(group: list[CoverText], position: int) -> bool:
    """Judul dan judul bahasa Inggris diberi jarak dari baris di atasnya."""
    return position > 0 and (group[position].size > group[position - 1].size or group[1].italic)


def add_cover(document, prepared: PreparedDocument) -> None:
    payload = prepared.payload
    groups = cover_groups(payload, bool(prepared.logo))
    width = text_width(payload.format)
    top, _, bottom, _ = page_margins(payload.format)

    def logo_size(height: float) -> tuple[float, float]:
        return prepared.logo.fit(min(LOGO_WIDTH, width), height)

    def height(group: Group, logo: float) -> float:
        if group == "logo":
            return logo_size(logo)[1] + 0.3
        rows = sum(
            (1 + int(len(line.text) * line.size * 0.0225 / width)) * line.size * 0.049 + 0.1
            for line in group
        )
        return rows + sum(0.45 for index in range(len(group)) if spaced_line(group, index))

    def leftover(logo: float) -> float:
        used = sum(height(group, logo) for group in groups)
        return PAGE_HEIGHT - top - bottom - 1.0 - used

    logo_height = LOGO_HEIGHT if leftover(LOGO_HEIGHT) >= 5 else SMALL_LOGO_HEIGHT
    gap = Cm(max(0.4, leftover(logo_height) / max(1, len(groups) - 1)))

    for index, group in enumerate(groups):
        before = gap if index else Pt(0)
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
            run = paragraph.add_run(line.text)
            run.font.size, run.font.bold = Pt(line.size), line.bold
            run.italic = line.italic or None
            if position == 0:
                paragraph.paragraph_format.space_before = before
            elif spaced_line(group, position):
                paragraph.paragraph_format.space_before = Pt(12)
