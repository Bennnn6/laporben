"""Buat contoh laporan yang dipakai tombol "Isi contoh data" dan tes.

Jalankan dari folder backend: pip install matplotlib && python scripts/build_sample.py
Angka pengukurannya ilustrasi, bukan hasil ukur.
"""

import base64
import io
import json
import math
from pathlib import Path

# ruff: noqa: E501
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from PIL import Image, ImageDraw  # noqa: E402

TARGET = Path(__file__).parents[2] / "frontend" / "public" / "contoh.json"
BLUE = "#1f458f"

distance = [1, 3, 5, 7, 10, 15]
rssi = [-40, -54, -59, -65, -69, -74]
throughput = [94.1, 88.6, 79.3, 61.5, 42.8, 23.7]

logs = [math.log10(d) for d in distance]
mean_x, mean_y = sum(logs) / 6, sum(rssi) / 6
slope = sum((x - mean_x) * (y - mean_y) for x, y in zip(logs, rssi, strict=True)) / sum(
    (x - mean_x) ** 2 for x in logs
)
intercept = mean_y - slope * mean_x
exponent = f"{-slope / 10:.2f}".replace(".", ",")
drop = rssi[0] - rssi[-1]
loss = f"{(1 - throughput[-1] / throughput[0]) * 100:.0f}"


def data_url(image_bytes: bytes) -> str:
    return "data:image/png;base64," + base64.b64encode(image_bytes).decode()


def chart(values, ylabel, fit=False) -> str:
    plt.rcParams.update({"font.family": "Liberation Sans", "font.size": 11})
    figure, axes = plt.subplots(figsize=(6.4, 3.7), dpi=170)
    if fit:
        xs = [1 + n * 0.1 for n in range(141)]
        axes.plot(
            xs,
            [intercept + slope * math.log10(x) for x in xs],
            color="#9aa6bd",
            linestyle="--",
            label="Model log-distance",
        )
    axes.plot(
        distance,
        values,
        color=BLUE,
        marker="o",
        linewidth=0 if fit else 2,
        label="Hasil pengukuran",
    )
    axes.set(xlabel="Jarak (m)", ylabel=ylabel, xticks=distance)
    if not fit:
        axes.set_ylim(0, 100)
    axes.spines[["top", "right"]].set_visible(False)
    axes.grid(axis="y", color="#e3e7ef")
    axes.set_axisbelow(True)
    if fit:
        axes.legend(frameon=False)
    figure.tight_layout()
    buffer = io.BytesIO()
    figure.savefig(buffer)
    plt.close(figure)
    image = Image.open(buffer).convert("RGB").quantize(64)
    output = io.BytesIO()
    image.save(output, "PNG", optimize=True)
    return data_url(output.getvalue())


def logo() -> str:
    """Lambang karangan: buku terbuka dengan gelombang sinyal."""
    size = 1200
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.ellipse((40, 40, 1160, 1160), fill=BLUE)
    draw.polygon([(250, 700), (580, 780), (580, 960), (250, 880)], fill="white")
    draw.polygon([(950, 700), (620, 780), (620, 960), (950, 880)], fill="white")
    for radius in (120, 230, 340):
        draw.arc(
            (600 - radius, 660 - radius, 600 + radius, 660 + radius),
            215,
            325,
            fill="#f2c230",
            width=52,
        )
    draw.ellipse((560, 610, 640, 690), fill="#f2c230")
    buffer = io.BytesIO()
    image.resize((400, 400), Image.Resampling.LANCZOS).save(buffer, "PNG", optimize=True)
    return data_url(buffer.getvalue())


def text(id_, value):
    return {"type": "paragraph", "id": id_, "text": value}


def items(id_, *values, ordered=True):
    return {"type": "list", "id": id_, "items": list(values), "ordered": ordered}


def section(id_, title, *blocks, role="body"):
    return {"id": id_, "title": title, "role": role, "blocks": list(blocks), "slide_points": None}


def chapter(id_, role, title, *sections, in_slides=True):
    return {
        "id": id_,
        "role": role,
        "title": title,
        "in_slides": in_slides,
        "sections": list(sections),
    }


def reference(key, type_, authors, year, title, container, **extra):
    base = {
        "key": key,
        "type": type_,
        "authors": authors,
        "organization": "",
        "year": year,
        "title": title,
        "container": container,
        "edition": "",
        "volume": "",
        "issue": "",
        "pages": "",
        "url": "",
        "accessed": "",
    }
    return {**base, **extra}


sample = {
    "identity": {
        "title": "Pengaruh Jarak terhadap Kuat Sinyal dan Throughput WiFi 2,4 GHz di Dalam Ruangan",
        "doc_type": "praktikum",
        "course": "Praktikum Komunikasi Nirkabel",
        "author": "Raka Pratama",
        "student_id": "1234567890",
        "study_program": "S1 Teknik Telekomunikasi",
        "faculty": "Fakultas Teknik Elektro",
        "university": "Universitas Contoh Nusantara",
        "supervisor": "Dr. Sari Lestari, S.T., M.T.",
        "year": 2026,
        "logo": logo(),
    },
    "format": {"margin": "4-3-3-3", "font": "times", "spacing": 1.5, "citation_style": "ieee"},
    "chapters": [
        chapter(
            "bab-1",
            "intro",
            "Pendahuluan",
            section(
                "latar",
                "Latar Belakang",
                text(
                    "latar-1",
                    "Jaringan WiFi menjadi sarana utama mahasiswa untuk mengakses "
                    "materi kuliah di laboratorium. Namun, kecepatan yang diterima sering berbeda "
                    "antara meja di dekat *access point* dan meja di ujung ruangan.",
                ),
                text(
                    "latar-2",
                    "Perbedaan itu terjadi karena daya sinyal turun seiring jarak dan "
                    "terhalang dinding maupun perabot [@rappaport]. Standar IEEE 802.11 "
                    "menurunkan laju data ketika kualitas sinyal memburuk, sehingga *throughput* "
                    "ikut turun [@ieee80211].",
                ),
                text(
                    "latar-3",
                    "Praktikum ini mengukur kuat sinyal dan *throughput* pada enam "
                    "jarak berbeda. Hasilnya dipakai untuk menentukan jarak kerja yang masih "
                    "layak di laboratorium.",
                ),
                role="background",
            ),
            section(
                "rumusan",
                "Rumusan Masalah",
                items(
                    "rumusan-1",
                    "Bagaimana pengaruh jarak terhadap nilai RSSI?",
                    "Bagaimana hubungan RSSI dengan *throughput* yang diterima?",
                    "Berapa nilai eksponen *path loss* ruangan laboratorium?",
                ),
                role="problem",
            ),
            section(
                "tujuan",
                "Tujuan",
                items(
                    "tujuan-1",
                    "Mengukur RSSI pada jarak 1 sampai 15 meter.",
                    "Membandingkan *throughput* pada setiap titik ukur.",
                    "Menghitung eksponen *path loss* dengan model *log-distance*.",
                ),
                role="objective",
            ),
        ),
        chapter(
            "bab-2",
            "theory",
            "Dasar Teori",
            section(
                "rssi",
                "Received Signal Strength Indicator",
                text(
                    "rssi-1",
                    "*Received Signal Strength Indicator* (RSSI) menyatakan daya sinyal "
                    "yang diterima perangkat dalam satuan dBm. Nilainya negatif; semakin mendekati "
                    "nol, semakin kuat sinyalnya.",
                ),
            ),
            section(
                "pathloss",
                "Model Path Loss Log-Distance",
                text(
                    "pathloss-1",
                    "Model *log-distance* menyatakan bahwa daya terima turun secara "
                    "logaritmik terhadap jarak [@rappaport]. Laju penurunannya ditentukan oleh "
                    "eksponen *path loss*, yang bernilai 2 di ruang bebas dan umumnya lebih besar "
                    "di dalam ruangan dengan banyak penghalang [@goldsmith].",
                ),
                text(
                    "pathloss-2",
                    "Rekomendasi ITU-R P.1238 memakai pendekatan serupa untuk "
                    "perencanaan sistem radio di dalam gedung [@itu1238].",
                ),
            ),
            in_slides=False,
        ),
        chapter(
            "bab-3",
            "method",
            "Metodologi",
            section(
                "alat",
                "Alat dan Perangkat Lunak",
                text(
                    "alat-1",
                    "Peralatan yang digunakan tercantum pada [#tabel-alat]. Semua "
                    "perangkat dipakai dengan konfigurasi yang sama di setiap titik ukur.",
                ),
                {
                    "type": "table",
                    "id": "tabel-alat",
                    "caption": "Alat dan perangkat lunak",
                    "headers": ["Alat", "Spesifikasi", "Fungsi"],
                    "rows": [
                        ["Access point", "IEEE 802.11n, 2,4 GHz", "Pemancar sinyal"],
                        ["Laptop", "Adaptor WiFi 802.11n", "Penerima dan pencatat RSSI"],
                        ["iPerf3", "Mode TCP, 60 detik", "Pengukur throughput"],
                        ["Meteran", "20 meter", "Penentu titik ukur"],
                    ],
                },
            ),
            section(
                "langkah",
                "Langkah Kerja",
                items(
                    "langkah-1",
                    "Memasang *access point* setinggi 1,5 meter dan mengatur kanal 6.",
                    "Menandai titik ukur pada jarak 1, 3, 5, 7, 10, dan 15 meter.",
                    "Mencatat RSSI sebanyak 30 kali di setiap titik, lalu mengambil rata-ratanya.",
                    "Menjalankan iPerf3 selama 60 detik di setiap titik.",
                    "Menghitung eksponen *path loss* dengan regresi linear.",
                ),
            ),
        ),
        chapter(
            "bab-4",
            "result",
            "Hasil dan Pembahasan",
            section(
                "hasil",
                "Hasil Pengukuran",
                text(
                    "hasil-1",
                    "[#tabel-hasil] memuat rata-rata RSSI dan *throughput* di enam titik "
                    f"ukur. RSSI turun {drop} dB dari jarak 1 meter ke 15 meter, sedangkan "
                    f"*throughput* berkurang {loss}%.",
                ),
                {
                    "type": "table",
                    "id": "tabel-hasil",
                    "caption": "Rata-rata RSSI dan *throughput* pada setiap jarak",
                    "headers": ["Jarak (m)", "RSSI (dBm)", "Throughput (Mbps)"],
                    "rows": [
                        [str(d), str(r), str(t).replace(".", ",")]
                        for d, r, t in zip(distance, rssi, throughput, strict=True)
                    ],
                },
            ),
            section(
                "analisis-rssi",
                "Analisis Kuat Sinyal",
                text(
                    "analisis-1",
                    "Pola penurunan RSSI pada [#gambar-rssi] mengikuti model "
                    f"*log-distance*. Regresi menghasilkan eksponen *path loss* {exponent}, lebih "
                    "besar daripada nilai ruang bebas. Selisih itu menunjukkan adanya redaman "
                    "tambahan dari partisi dan lemari di laboratorium.",
                ),
                {
                    "type": "figure",
                    "id": "gambar-rssi",
                    "caption": "RSSI terhadap jarak dan model *log-distance*",
                    "image": chart(rssi, "RSSI (dBm)", fit=True),
                },
            ),
            section(
                "analisis-throughput",
                "Analisis Throughput",
                text(
                    "analisis-2",
                    "Grafik pada [#gambar-throughput] menunjukkan *throughput* masih "
                    "di atas 75 Mbps sampai jarak 5 meter. Penurunan paling tajam terjadi antara 5 "
                    "dan 10 meter, ketika RSSI turun melewati -60 dBm.",
                ),
                {
                    "type": "figure",
                    "id": "gambar-throughput",
                    "caption": "*Throughput* terhadap jarak",
                    "image": chart(throughput, "Throughput (Mbps)"),
                },
            ),
        ),
        chapter(
            "bab-5",
            "closing",
            "Penutup",
            section(
                "kesimpulan",
                "Kesimpulan",
                items(
                    "kesimpulan-1",
                    f"RSSI turun dari {rssi[0]} dBm pada 1 meter menjadi {rssi[-1]} dBm pada 15 "
                    "meter.",
                    f"*Throughput* turun {loss}% pada rentang jarak yang sama.",
                    f"Eksponen *path loss* laboratorium adalah {exponent}.",
                ),
                role="conclusion",
            ),
            section(
                "saran",
                "Saran",
                items(
                    "saran-1",
                    "Mengulang pengukuran pada pita 5 GHz sebagai pembanding.",
                    "Menambah titik ukur di balik dinding untuk memisahkan pengaruh jarak dan "
                    "penghalang.",
                ),
                role="suggestion",
            ),
        ),
    ],
    "references": [
        reference(
            "rappaport",
            "book",
            ["Theodore S. Rappaport"],
            "2002",
            "Wireless Communications: Principles and Practice",
            "Prentice Hall",
            edition="2",
        ),
        reference(
            "goldsmith",
            "book",
            ["Andrea Goldsmith"],
            "2005",
            "Wireless Communications",
            "Cambridge University Press",
        ),
        reference(
            "ieee80211",
            "book",
            [],
            "2021",
            "IEEE Standard for Information Technology: Wireless LAN Medium Access Control "
            "(MAC) and Physical Layer (PHY) Specifications, IEEE Std 802.11-2020",
            "IEEE",
            organization="IEEE",
        ),
        reference(
            "itu1238",
            "book",
            [],
            "2019",
            "Recommendation ITU-R P.1238-10: Propagation data and prediction methods for the "
            "planning of indoor radiocommunication systems",
            "ITU",
            organization="International Telecommunication Union",
        ),
    ],
}

rssi_chart = sample["chapters"][3]["sections"][1]["blocks"][1]["image"]
TARGET.with_name("contoh-grafik.png").write_bytes(base64.b64decode(rssi_chart.split(",")[1]))
TARGET.parent.mkdir(parents=True, exist_ok=True)
TARGET.write_text(json.dumps(sample, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(f"{TARGET} {TARGET.stat().st_size // 1024} KB, eksponen {exponent}, turun {loss}%")
