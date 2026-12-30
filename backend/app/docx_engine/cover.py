from docx.shared import Cm, Pt

from app.core.document import PreparedDocument
from app.core.runs import upper

DOC_TYPES = {
    "praktikum": "Laporan Praktikum",
    "makalah": "Makalah",
    "magang": "Laporan Magang",
}
OPENING = {name.upper() for name in DOC_TYPES.values()} | {"LAPORAN KERJA PRAKTIK"}
LOGO_SIZE = 4.0
USABLE_HEIGHT = 29.7 - 6.0


def purpose(identity) -> str:
    if not identity.course:
        return ""
    if identity.doc_type == "magang":
        return f"Dilaksanakan di {identity.course}"
    return f"Disusun untuk memenuhi tugas mata kuliah {identity.course}"


def institution(identity) -> list:
    return [
        (identity.study_program.upper(), 14, True),
        (identity.faculty.upper(), 14, True),
        (identity.university.upper(), 14, True),
        (str(identity.year or ""), 14, True),
    ]


def general_cover(identity) -> list:
    """Tiap grup berisi daftar (teks, ukuran, tebal), atau penanda "logo"."""
    supervisor_label = "Dosen Pembimbing" if identity.doc_type == "magang" else "Dosen Pengampu"
    return [
        [(DOC_TYPES[identity.doc_type].upper(), 14, True), (upper(identity.title), 16, True)],
        [(purpose(identity), 12, False)],
        "logo",
        [
            ("Disusun oleh:", 12, False),
            (identity.author, 12, True),
            (identity.student_id, 12, True),
        ],
        [(f"{supervisor_label}:", 12, False), (identity.supervisor, 12, True)]
        if identity.supervisor
        else [],
        institution(identity),
    ]


def telu_cover(identity) -> list:
    """Urutan Lampiran V Buku Panduan KP FTE Universitas Telkom 2022."""
    internship = identity.doc_type == "magang"
    kind = "LAPORAN KERJA PRAKTIK" if internship else DOC_TYPES[identity.doc_type].upper()
    supervisor = [
        ("Pembimbing Akademik:" if internship else "Dosen Pengampu:", 12, False),
        (identity.supervisor, 12, True),
        (f"NIP {identity.supervisor_id}" if identity.supervisor_id else "", 12, False),
    ]
    place = (
        [
            (identity.course.upper(), 14, True),
            (f"Periode {identity.period}" if identity.period else "", 12, False),
        ]
        if internship
        else [(purpose(identity), 12, False)]
    )
    return [
        "logo",
        [(kind, 14, True), (upper(identity.title), 16, True)],
        place,
        [
            ("Oleh:", 12, False),
            (identity.author, 12, True),
            (f"NIM {identity.student_id}" if identity.student_id else "", 12, True),
        ],
        supervisor if identity.supervisor else [],
        institution(identity),
    ]


def add_cover(document, prepared: PreparedDocument) -> None:
    identity = prepared.payload.identity
    is_telu = prepared.payload.format.guideline == "telu_fte"
    groups = telu_cover(identity) if is_telu else general_cover(identity)
    if not prepared.logo:
        groups.remove("logo")
    groups = [group if group == "logo" else [line for line in group if line[0]] for group in groups]
    groups = [group for group in groups if group]

    def height(group) -> float:
        if group == "logo":
            return LOGO_SIZE + 0.3
        return sum((1 + len(text) * size // 700) * size * 0.049 + 0.1 for text, size, _ in group)

    leftover = USABLE_HEIGHT - 1.0 - sum(map(height, groups))
    gap = Cm(max(0.6, leftover / max(1, len(groups) - 1)))

    for index, group in enumerate(groups):
        before = gap if index else Pt(0)
        if group == "logo":
            paragraph = document.add_paragraph(style="Sampul")
            width, _ = prepared.logo.fit(LOGO_SIZE, LOGO_SIZE)
            picture = paragraph.add_run().add_picture(prepared.logo.stream(), width=Cm(width))
            picture._inline.docPr.set("descr", "Logo kampus")
            paragraph.paragraph_format.space_before = before
            continue
        for position, (text, size, bold) in enumerate(group):
            paragraph = document.add_paragraph(style="Sampul")
            run = paragraph.add_run(text)
            run.font.size, run.font.bold = Pt(size), bold
            if position == 0:
                paragraph.paragraph_format.space_before = before
            elif group[0][0] in OPENING and position == 1:
                paragraph.paragraph_format.space_before = Pt(12)
