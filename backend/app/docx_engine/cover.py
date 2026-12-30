"""Halaman sampul. Tiap jenis laporan punya urutan baris sendiri."""

from docx.shared import Cm, Pt

from app.core.document import PreparedDocument
from app.core.runs import upper
from app.schema import Identity, ProjectPayload

DOC_TYPES = {
    "praktikum": "Laporan Praktikum",
    "makalah": "Makalah",
    "tugas_besar": "Laporan Tugas Besar",
    "magang": "Laporan Magang",
    "ta": "Tugas Akhir",
}
TELKOM_NAMES = {"magang": "Laporan Kerja Praktik"}
OPENING = {name.upper() for name in (*DOC_TYPES.values(), *TELKOM_NAMES.values())}
LOGO_SIZE, SMALL_LOGO_SIZE = 4.0, 3.0
USABLE_HEIGHT = 29.7 - 6.0

Line = tuple[str, int, bool]
Group = list[Line] | str


def purpose(identity: Identity) -> str:
    if not identity.course or identity.doc_type == "ta":
        return ""
    if identity.doc_type == "magang":
        return f"Dilaksanakan di {identity.course}"
    if identity.doc_type == "praktikum":
        return identity.course
    return f"Disusun untuk memenuhi tugas mata kuliah {identity.course}"


def institution(identity: Identity) -> list[Line]:
    names = [identity.study_program, identity.faculty, identity.university, identity.city]
    return [(name.upper(), 14, True) for name in names] + [(str(identity.year or ""), 14, True)]


def author_lines(identity: Identity, number_label: str = "") -> list[Line]:
    """Satu penulis ditulis dua baris; kelompok ditulis satu baris per anggota."""
    authors = identity.authors()
    class_line = (identity.class_label(), 12, False)
    if len(authors) > 1:
        rows = [f"{m.name} ({m.student_id})" if m.student_id else m.name for m in authors]
        return [(identity.group_name, 12, True), *((row, 12, False) for row in rows), class_line]
    number = f"{number_label}{identity.student_id}" if identity.student_id else ""
    return [(identity.author, 12, True), (number, 12, True), class_line]


def person(label: str, name: str, number: str = "") -> list[Line]:
    if not name:
        return []
    return [(label, 12, False), (name, 12, True), (f"NIP {number}" if number else "", 12, False)]


def general_cover(identity: Identity) -> list[Group]:
    """Tugas besar, makalah, praktikum, dan magang di luar pedoman KP Telkom University."""
    supervisor = "Dosen Pembimbing:" if identity.doc_type == "magang" else "Dosen Pengampu:"
    assistant = identity.assistant if identity.doc_type == "praktikum" else ""
    return [
        [(DOC_TYPES[identity.doc_type].upper(), 14, True), (upper(identity.title), 16, True)],
        [(purpose(identity), 12, False)],
        "logo",
        [("Disusun oleh:", 12, False), *author_lines(identity)],
        [*person(supervisor, identity.supervisor), *person("Asisten Praktikum:", assistant)],
        institution(identity),
    ]


def internship_cover(identity: Identity) -> list[Group]:
    """Urutan Lampiran V Buku Panduan KP FTE Universitas Telkom 2022."""
    period = f"Periode {identity.period}" if identity.period else ""
    return [
        "logo",
        [("LAPORAN KERJA PRAKTIK", 14, True), (upper(identity.title), 16, True)],
        [(identity.course.upper(), 14, True), (period, 12, False)],
        [("Oleh:", 12, False), *author_lines(identity, "NIM ")],
        person("Pembimbing Akademik:", identity.supervisor, identity.supervisor_id),
        institution(identity),
    ]


def thesis_cover(identity: Identity) -> list[Group]:
    """Urutan template buku TA S1 Teknik Telekomunikasi Universitas Telkom."""
    program = identity.study_program
    return [
        [(upper(identity.title), 16, True), (upper(identity.title_en), 14, True)],
        [("TUGAS AKHIR", 14, True)],
        [
            ("Disusun sebagai salah satu syarat untuk menyelesaikan", 12, False),
            (f"Program Studi {program}" if program else "pendidikan sarjana", 12, False),
        ],
        [("Disusun oleh:", 12, False), *author_lines(identity)],
        "logo",
        institution(identity)[1:],
    ]


def cover_groups(payload: ProjectPayload, has_logo: bool) -> list[Group]:
    """Isi sampul per kelompok baris. Dipakai juga oleh pratinjau."""
    identity = payload.identity
    if identity.doc_type == "ta":
        groups = thesis_cover(identity)
    elif identity.doc_type == "magang" and payload.format.guideline == "telkom":
        groups = internship_cover(identity)
    else:
        groups = general_cover(identity)
    filled = []
    for group in groups:
        if group == "logo":
            filled += ["logo"] if has_logo else []
        elif lines := [line for line in group if line[0]]:
            filled.append(lines)
    return filled


def add_cover(document, prepared: PreparedDocument) -> None:
    groups = cover_groups(prepared.payload, bool(prepared.logo))

    def height(group: Group, logo: float) -> float:
        if group == "logo":
            return logo + 0.3
        return sum((1 + len(text) * size // 700) * size * 0.049 + 0.1 for text, size, _ in group)

    logo_size = LOGO_SIZE
    leftover = USABLE_HEIGHT - 1.0 - sum(height(group, logo_size) for group in groups)
    if leftover < 5:
        logo_size = SMALL_LOGO_SIZE
        leftover += LOGO_SIZE - SMALL_LOGO_SIZE
    gap = Cm(max(0.4, leftover / max(1, len(groups) - 1)))

    for index, group in enumerate(groups):
        before = gap if index else Pt(0)
        if group == "logo":
            paragraph = document.add_paragraph(style="Sampul")
            width, _ = prepared.logo.fit(logo_size, logo_size)
            picture = paragraph.add_run().add_picture(prepared.logo.stream(), width=Cm(width))
            picture._inline.docPr.set("descr", "Logo kampus")
            paragraph.paragraph_format.space_before = before
            continue
        for position, (text, size, bold) in enumerate(group):
            paragraph = document.add_paragraph(style="Sampul")
            run = paragraph.add_run(text)
            run.font.size, run.font.bold = Pt(size), bold
            identity = prepared.payload.identity
            run.italic = bool(identity.title_en) and text == upper(identity.title_en) or None
            if position == 0:
                paragraph.paragraph_format.space_before = before
            elif position == 1 and (group[0][0] in OPENING or run.italic):
                paragraph.paragraph_format.space_before = Pt(12)
