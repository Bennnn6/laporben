"""Pembuat payload kecil untuk tes."""

import base64
import copy
import io

from PIL import Image

from app.schema import ProjectPayload


def image_url(size=(400, 200), color=(31, 79, 163), mode="RGB", fmt="PNG", **save) -> str:
    buffer = io.BytesIO()
    Image.new(mode, size, color).save(buffer, fmt, **save)
    encoded = base64.b64encode(buffer.getvalue()).decode()
    return f"data:image/{fmt.lower()};base64,{encoded}"


def paragraph(id_: str, text: str) -> dict:
    return {"type": "paragraph", "id": id_, "text": text}


def section(id_: str, title: str, *blocks: dict, role="body", slide_points=None) -> dict:
    return {
        "id": id_,
        "title": title,
        "role": role,
        "blocks": list(blocks),
        "slide_points": slide_points,
    }


BOOK = {
    "key": "rappaport",
    "type": "book",
    "authors": ["Theodore S. Rappaport"],
    "year": "2002",
    "title": "Wireless Communications: Principles and Practice",
    "edition": "2",
    "container": "Prentice Hall",
}
JOURNAL = {
    "key": "andi",
    "type": "journal",
    "authors": ["Andi Wijaya", "Budi Santoso"],
    "year": "2021",
    "title": "Analisis redaman dalam ruangan",
    "container": "Jurnal Contoh",
    "volume": "5",
    "issue": "2",
    "pages": "10-18",
}


def raw_payload(**changes) -> dict:
    data = {
        "identity": {
            "title": "Pengukuran Sinyal WiFi",
            "doc_type": "praktikum",
            "course": "Praktikum Nirkabel",
            "author": "Raka Pratama",
            "student_id": "1234567890",
            "study_program": "Teknik Telekomunikasi",
            "faculty": "Fakultas Teknik Elektro",
            "university": "Universitas Contoh Nusantara",
            "supervisor": "Dr. Sari Lestari",
            "year": 2026,
            "logo": None,
        },
        "format": {
            "margin": "4-3-3-3",
            "font": "times",
            "spacing": 1.5,
            "citation_style": "ieee",
        },
        "chapters": [
            {
                "id": "c1",
                "role": "intro",
                "title": "Pendahuluan",
                "in_slides": True,
                "sections": [
                    section(
                        "s1",
                        "Latar Belakang",
                        paragraph(
                            "p1", "Sinyal WiFi melemah terhadap jarak [@andi]. Dinding ikut."
                        ),
                        role="background",
                    ),
                    section(
                        "s2",
                        "Rumusan Masalah",
                        {
                            "type": "list",
                            "id": "l1",
                            "items": ["Berapa redamannya?"],
                            "ordered": True,
                        },
                        role="problem",
                    ),
                    section(
                        "s3",
                        "Tujuan",
                        {
                            "type": "list",
                            "id": "l2",
                            "items": ["Mengukur redaman."],
                            "ordered": True,
                        },
                        role="objective",
                    ),
                ],
            },
            {
                "id": "c2",
                "role": "theory",
                "title": "Dasar Teori",
                "in_slides": False,
                "sections": [
                    section("s4", "RSSI", paragraph("p2", "RSSI adalah daya [@rappaport]."))
                ],
            },
            {
                "id": "c3",
                "role": "result",
                "title": "Hasil dan Pembahasan",
                "in_slides": True,
                "sections": [
                    section(
                        "s5",
                        "Hasil Pengukuran",
                        paragraph("p3", "Nilai rata-rata ada di [#t1]. Grafiknya ada di [#f1]."),
                        {
                            "type": "table",
                            "id": "t1",
                            "caption": "Hasil RSSI",
                            "headers": ["Jarak (m)", "RSSI (dBm)"],
                            "rows": [["1", "-40"], ["5", "-58"]],
                        },
                        {
                            "type": "figure",
                            "id": "f1",
                            "caption": "Grafik RSSI",
                            "image": image_url(),
                        },
                    )
                ],
            },
            {
                "id": "c4",
                "role": "closing",
                "title": "Penutup",
                "in_slides": True,
                "sections": [
                    section(
                        "s6",
                        "Kesimpulan",
                        paragraph("p4", "Redaman naik 18 dB."),
                        role="conclusion",
                    ),
                    section(
                        "s7", "Saran", paragraph("p5", "Ukur di lantai lain."), role="suggestion"
                    ),
                ],
            },
        ],
        "references": copy.deepcopy([JOURNAL, BOOK]),
    }
    data.update(changes)
    return data


def payload(**changes) -> ProjectPayload:
    return ProjectPayload.model_validate(raw_payload(**changes))
