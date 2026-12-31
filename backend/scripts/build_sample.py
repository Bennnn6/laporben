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


NO_FRONT = {
    "approval": False,
    "originality": False,
    "abstract_en": "",
    "abstract": "",
    "preface": "",
    "list_of_figures": False,
    "list_of_tables": False,
}

sample = {
    "identity": {
        "title": "Pengaruh Jarak terhadap Kuat Sinyal dan Throughput WiFi 2,4 GHz di Dalam Ruangan",
        "doc_type": "praktikum",
        "city": "",
        "title_en": "",
        "members": [],
        "group_name": "",
        "class_name": "",
        "supervisor_2": "",
        "supervisor_2_id": "",
        "assistant": "",
        "course": "Praktikum Komunikasi Nirkabel",
        "author": "Raka Pratama",
        "student_id": "1234567890",
        "study_program": "S1 Teknik Telekomunikasi",
        "faculty": "Fakultas Teknik Elektro",
        "university": "Universitas Contoh Nusantara",
        "supervisor": "Dr. Sari Lestari, S.T., M.T.",
        "supervisor_id": "",
        "field_supervisor": "",
        "field_supervisor_id": "",
        "period": "",
        "year": 2026,
        "logo": logo(),
    },
    "format": {
        "guideline": "umum",
        "page_number": "bawah",
        "chapter_style": "bab",
        "margin": "4-3-3-3",
        "font": "times",
        "spacing": 1.5,
        "citation_style": "ieee",
    },
    "front_matter": NO_FRONT,
    "slides": {"theme": "akademik", "accent": None},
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


def diagram() -> str:
    """Jalur pemantauan dari sentral sampai pelanggan."""
    figure, axes = plt.subplots(figsize=(6.4, 2.3), dpi=170)
    axes.set(xlim=(0, 10), ylim=(0, 3))
    axes.axis("off")
    boxes = [
        ("OLT", "Sentral"),
        ("ODC", "Splitter 1:4"),
        ("ODP", "Splitter 1:8"),
        ("ONT", "Pelanggan"),
    ]
    for index, (name, note) in enumerate(boxes):
        left = 0.1 + index * 2.6
        axes.add_patch(
            plt.Rectangle((left, 0.9), 1.8, 1.3, facecolor="#edf1f8", edgecolor=BLUE, linewidth=1.4)
        )
        axes.text(left + 0.9, 1.72, name, ha="center", va="center", weight="bold", fontsize=12)
        axes.text(left + 0.9, 1.25, note, ha="center", va="center", fontsize=9)
        if index < len(boxes) - 1:
            axes.annotate(
                "",
                (left + 2.55, 1.55),
                (left + 1.85, 1.55),
                arrowprops={"arrowstyle": "->", "color": BLUE, "linewidth": 1.4},
            )
    figure.tight_layout(pad=0.3)
    buffer = io.BytesIO()
    figure.savefig(buffer)
    plt.close(figure)
    output = io.BytesIO()
    Image.open(buffer).convert("RGB").quantize(64).save(output, "PNG", optimize=True)
    return data_url(output.getvalue())


# Susunannya mengikuti Buku Panduan Kerja Praktik FTE Universitas Telkom 2022.
internship = {
    "identity": {
        "title": "Pemantauan Redaman Jaringan Akses Fiber Optik GPON di Wilayah Contoh",
        "doc_type": "magang",
        "city": "Bandung",
        "title_en": "",
        "members": [],
        "group_name": "",
        "class_name": "",
        "supervisor_2": "",
        "supervisor_2_id": "",
        "assistant": "",
        "course": "PT Contoh Nusantara",
        "author": "Nama Mahasiswa",
        "student_id": "0000000000",
        "study_program": "S1 Teknik Telekomunikasi",
        "faculty": "Fakultas Teknik Elektro",
        "university": "Universitas Telkom",
        "supervisor": "Nama Dosen, S.T., M.T.",
        "supervisor_id": "00000000",
        "field_supervisor": "Nama Pembimbing Lapangan",
        "field_supervisor_id": "00000000",
        "period": "1 Juli - 14 Agustus 2026",
        "year": 2026,
        "logo": None,
    },
    "format": {
        "guideline": "telkom",
        "page_number": "kanan_atas",
        "chapter_style": "bab",
        "margin": "4-3-3-3",
        "font": "times",
        "spacing": 1.5,
        "citation_style": "ieee",
    },
    "front_matter": {
        "approval": True,
        "originality": False,
        "abstract_en": "",
        "abstract": "Laporan ini membahas pemantauan redaman pada jaringan akses fiber optik "
        "berbasis GPON selama kerja praktik di PT Contoh Nusantara. Kegiatan meliputi pengukuran "
        "daya terima di sisi pelanggan, perhitungan *link budget*, dan perbaikan titik yang "
        "redamannya melewati batas. Dari lima titik yang diperiksa, satu titik berada di bawah "
        "batas -27 dBm dan kembali normal setelah konektornya diganti.",
        "preface": "Puji syukur penulis panjatkan ke hadirat Tuhan Yang Maha Esa karena laporan "
        "kerja praktik ini dapat diselesaikan.\nPenulis berterima kasih kepada pembimbing akademik, "
        "pembimbing lapangan, dan seluruh tim PT Contoh Nusantara yang telah membimbing selama "
        "kegiatan berlangsung.",
        "list_of_figures": True,
        "list_of_tables": True,
    },
    "slides": {"theme": "panel", "accent": "#B3261E"},
    "chapters": [
        chapter(
            "bab-1",
            "intro",
            "Pendahuluan",
            section(
                "latar",
                "Latar Belakang Penugasan",
                text(
                    "latar-1",
                    "Layanan internet rumah kini banyak memakai jaringan fiber optik "
                    "berbasis GPON. Kualitas layanannya bergantung pada daya optik yang sampai di "
                    "perangkat pelanggan.",
                ),
                text(
                    "latar-2",
                    "Redaman yang berlebihan membuat koneksi tidak stabil atau putus. "
                    "Karena itu, perusahaan memantau daya terima secara rutin dan memperbaiki "
                    "titik yang melewati batas [@g9842].",
                ),
                role="background",
            ),
            section(
                "lingkup",
                "Lingkup Penugasan",
                text(
                    "lingkup-1",
                    "Penugasan dilakukan di unit operasi jaringan akses selama enam "
                    "minggu. Pekerjaannya mencakup pengukuran daya di pelanggan dan pencatatan "
                    "hasilnya di sistem pemantauan.",
                ),
            ),
            section(
                "target",
                "Target Pemecahan Masalah",
                items(
                    "target-1",
                    "Mengetahui titik pelanggan yang daya terimanya melewati batas.",
                    "Menemukan penyebab redaman berlebih pada titik tersebut.",
                    "Mengembalikan daya terima ke rentang normal.",
                ),
            ),
            section(
                "metode",
                "Metode Pelaksanaan",
                text(
                    "metode-1",
                    "Data dikumpulkan lewat observasi lapangan, wawancara dengan "
                    "teknisi, dan pengukuran memakai *optical power meter*. Teori pendukung "
                    "diambil dari buku dan rekomendasi ITU-T.",
                ),
            ),
            section(
                "jadwal",
                "Rencana dan Penjadwalan Kerja",
                text("jadwal-1", "Kegiatan disusun per dua minggu seperti pada [#tabel-jadwal]."),
                {
                    "type": "table",
                    "id": "tabel-jadwal",
                    "caption": "Jadwal kerja praktik",
                    "headers": ["Minggu", "Kegiatan"],
                    "rows": [
                        ["1-2", "Pengenalan unit dan perangkat jaringan akses"],
                        ["3-4", "Pengukuran daya terima di pelanggan"],
                        ["5-6", "Perbaikan, evaluasi, dan penyusunan laporan"],
                    ],
                },
            ),
        ),
        chapter(
            "bab-2",
            "other",
            "Profil Institusi Kerja Praktik",
            section(
                "profil",
                "Profil Perusahaan",
                text(
                    "profil-1",
                    "PT Contoh Nusantara adalah nama rekaan untuk contoh ini. Ganti "
                    "bagian ini dengan sejarah singkat, bidang usaha, dan layanan perusahaan "
                    "tempat kerja praktik.",
                ),
            ),
            section(
                "lokasi",
                "Lokasi dan Unit Pelaksanaan Kerja",
                text(
                    "lokasi-1",
                    "Kerja praktik dilaksanakan di unit operasi jaringan akses. Unit "
                    "ini menangani pemasangan, pemantauan, dan perbaikan jaringan pelanggan.",
                ),
            ),
            in_slides=False,
        ),
        chapter(
            "bab-3",
            "result",
            "Kegiatan Kerja Praktik dan Pembahasan Kritis",
            section(
                "skematik",
                "Skematik Umum Sistem",
                text(
                    "skematik-1",
                    "Jalur optik pada [#gambar-jalur] dimulai dari OLT di sentral, "
                    "lalu dibagi dua kali sebelum sampai ke ONT pelanggan. Dua *splitter* itu "
                    "menyumbang redaman terbesar pada jalur.",
                ),
                {
                    "type": "figure",
                    "id": "gambar-jalur",
                    "caption": "Jalur optik dari sentral ke pelanggan",
                    "image": diagram(),
                },
            ),
            section(
                "budget",
                "Perhitungan Link Budget",
                text(
                    "budget-1",
                    "Total redaman pada [#tabel-budget] adalah 20,63 dB. Dengan daya "
                    "kirim 3 dBm, daya terima yang diharapkan adalah -17,63 dBm. Nilai ini masih "
                    "di atas batas sensitivitas -27 dBm [@g9842].",
                ),
                {
                    "type": "table",
                    "id": "tabel-budget",
                    "caption": "Rincian redaman jalur optik",
                    "headers": ["Komponen", "Jumlah", "Redaman (dB)"],
                    "rows": [
                        ["Serat optik 0,35 dB/km", "4 km", "1,40"],
                        ["Splitter 1:4", "1", "7,25"],
                        ["Splitter 1:8", "1", "10,38"],
                        ["Konektor 0,25 dB", "4", "1,00"],
                        ["Sambungan 0,10 dB", "6", "0,60"],
                    ],
                },
            ),
            section(
                "pengukuran",
                "Hasil Pengukuran dan Perbaikan",
                text(
                    "pengukuran-1",
                    "Pada [#tabel-ukur], empat titik berada dalam rentang normal. "
                    "Titik D hanya menerima -28,3 dBm, di bawah batas -27 dBm.",
                ),
                {
                    "type": "table",
                    "id": "tabel-ukur",
                    "caption": "Daya terima di lima titik",
                    "headers": ["Titik", "Daya terima (dBm)", "Keterangan"],
                    "rows": [
                        ["A", "-19,2", "Normal"],
                        ["B", "-21,5", "Normal"],
                        ["C", "-24,8", "Normal"],
                        ["D", "-28,3", "Di bawah batas"],
                        ["E", "-20,1", "Normal"],
                    ],
                },
                text(
                    "pengukuran-2",
                    "Pemeriksaan di titik D menemukan konektor yang kotor dan "
                    "retak. Setelah konektor diganti, daya terima naik 5,9 dB menjadi -22,4 dBm.",
                ),
            ),
            section(
                "kritis",
                "Pembahasan Kritis",
                text(
                    "kritis-1",
                    "Hasil di lapangan lebih rendah daripada perhitungan karena "
                    "tekukan kabel dan kondisi konektor tidak masuk dalam *link budget*. Teori "
                    "redaman serat menjelaskan bahwa tekukan kecil sudah menambah rugi daya "
                    "[@keiser].",
                ),
                text(
                    "kritis-2",
                    "Pemeriksaan konektor sebaiknya dilakukan sebelum mengganti kabel. "
                    "Langkah ini lebih cepat dan murah untuk masalah seperti di titik D.",
                ),
            ),
        ),
        chapter(
            "bab-4",
            "closing",
            "Simpulan dan Saran",
            section(
                "simpulan",
                "Simpulan",
                items(
                    "simpulan-1",
                    "Satu dari lima titik memiliki daya terima di bawah batas -27 dBm.",
                    "Penyebabnya adalah konektor yang kotor dan retak.",
                    "Penggantian konektor menaikkan daya terima menjadi -22,4 dBm.",
                ),
                role="conclusion",
            ),
            section(
                "saran",
                "Saran",
                items(
                    "saran-1",
                    "Perusahaan dapat menjadwalkan pembersihan konektor secara berkala.",
                    "Materi pengukuran optik di kuliah dapat ditambah praktik lapangan.",
                ),
                role="suggestion",
            ),
        ),
    ],
    "references": [
        reference(
            "g9842",
            "book",
            [],
            "2019",
            "Recommendation ITU-T G.984.2: Gigabit-capable passive optical networks (G-PON): "
            "Physical media dependent (PMD) layer specification",
            "ITU",
            organization="International Telecommunication Union",
        ),
        reference(
            "keiser",
            "book",
            ["Gerd Keiser"],
            "2011",
            "Optical Fiber Communications",
            "McGraw-Hill",
            edition="4",
        ),
    ],
}


# Tugas besar kelompok memakai isi praktikum yang sama, dengan identitas dan desain berbeda.
group = json.loads(json.dumps(sample).replace("Praktikum ini", "Tugas besar ini"))
group["identity"].update(
    doc_type="tugas_besar",
    course="Komunikasi Nirkabel",
    author="Mahasiswa Satu",
    student_id="0000000001",
    members=[
        {"name": "Mahasiswa Dua", "student_id": "0000000002"},
        {"name": "Mahasiswa Tiga", "student_id": "0000000003"},
        {"name": "Mahasiswa Empat", "student_id": "0000000004"},
    ],
    group_name="Kelompok 1",
    class_name="TT-00-01",
    university="Universitas Contoh Nusantara",
    supervisor="Nama Dosen, S.T., M.T.",
    city="Bandung",
    logo=sample["identity"]["logo"],
)
group["format"]["guideline"] = "telkom"
group["chapters"][2]["title"] = "Perancangan"
group["chapters"][3]["title"] = "Hasil dan Analisis"
group["front_matter"].update(
    preface="Puji syukur kami panjatkan ke hadirat Tuhan Yang Maha Esa karena laporan tugas besar "
    "ini selesai tepat waktu.\nKami berterima kasih kepada dosen pengampu dan semua pihak yang "
    "membantu. Kritik dan saran kami terima untuk perbaikan laporan ini."
)
group["slides"] = {"theme": "kampus", "accent": None}


# Dokumen CD-3 fiktif. Susunannya mengikuti template FTE Telkom University.
capstone = {
    "identity": {
        **group["identity"],
        "title": "Sistem Pemantauan Kualitas Air Kolam Ikan Berbasis IoT",
        "doc_type": "capstone",
        "capstone_doc": "CD-3",
        "course": "",
        "group_name": "",
        "class_name": "",
        "members": group["identity"]["members"][:2],
        "supervisor": "Nama Pembimbing Satu, S.T., M.T.",
        "supervisor_id": "",
        "supervisor_2": "Nama Pembimbing Dua, S.T., M.T.",
        "approved_on": "",
    },
    "format": {
        **group["format"],
        "margin": "2.54",
        "page_number": "kanan_atas",
        "chapter_style": "angka",
    },
    "front_matter": {
        "approval": True,
        "contents": False,
        "revisions": [
            {
                "version": "01",
                "date": "10/11/2026",
                "note": "Draf awal",
                "fix": "Menulis tiga alternatif solusi",
                "pages": "Semua",
            },
            {
                "version": "02",
                "date": "24/11/2026",
                "note": "Bobot kriteria belum dijelaskan",
                "fix": "Menambah alasan pemilihan bobot",
                "pages": "2",
            },
        ],
    },
    "slides": {"theme": "kampus", "accent": None},
    "chapters": [
        chapter(
            "alternatif",
            "method",
            "Alternatif Usulan Solusi",
            section(
                "opsi-a",
                "Solusi A: WiFi dan Server Lokal",
                text(
                    "opsi-a-1",
                    "Sensor mengirim data lewat WiFi ke komputer di dekat kolam. "
                    "Biayanya paling rendah, tetapi jangkauannya hanya sekitar 50 meter.",
                ),
            ),
            section(
                "opsi-b",
                "Solusi B: LoRa dan Gateway",
                text(
                    "opsi-b-1",
                    "Setiap kolam memakai simpul LoRa yang mengirim data ke satu gateway. "
                    "Satu gateway dapat melayani banyak kolam dalam satu area [@lora].",
                ),
            ),
            section(
                "opsi-c",
                "Solusi C: Modem Seluler",
                text(
                    "opsi-c-1",
                    "Setiap simpul memakai modem seluler sendiri. Pemasangannya mudah, "
                    "tetapi setiap kolam membutuhkan paket data.",
                ),
            ),
        ),
        chapter(
            "pemilihan",
            "result",
            "Analisis dan Pemilihan Solusi",
            section(
                "matriks",
                "Matriks Keputusan",
                text(
                    "matriks-1",
                    "Penilaian pada [#tabel-matriks] memakai skala 1 sampai 5. "
                    "Solusi B memperoleh nilai tertinggi, yaitu 4,10.",
                ),
                {
                    "type": "table",
                    "id": "tabel-matriks",
                    "caption": "Matriks keputusan pemilihan solusi",
                    "headers": ["Kriteria", "Bobot", "Solusi A", "Solusi B", "Solusi C"],
                    "rows": [
                        ["Biaya perangkat", "30%", "5", "4", "3"],
                        ["Jangkauan", "30%", "2", "5", "5"],
                        ["Biaya bulanan", "20%", "5", "4", "1"],
                        ["Kemudahan pemasangan", "20%", "3", "3", "4"],
                        ["Nilai akhir", "100%", "3,70", "4,10", "3,40"],
                    ],
                },
            ),
        ),
        chapter(
            "desain",
            "method",
            "Desain Solusi Terpilih",
            section(
                "umum",
                "Desain Umum",
                text(
                    "umum-1",
                    "Sistem terdiri atas simpul sensor, gateway, server, dan halaman web. "
                    "Simpul membaca suhu, pH, dan kekeruhan setiap 10 menit. "
                    "Peternak menerima pemberitahuan ketika nilai keluar dari batas.",
                ),
            ),
            section(
                "detail",
                "Desain Detail",
                text(
                    "detail-1", "Desain detail dibagi menjadi perangkat keras dan perangkat lunak."
                ),
            ),
            {
                **section(
                    "keras",
                    "Perangkat Keras",
                    items(
                        "keras-1",
                        "Mikrokontroler membaca tiga sensor secara bergantian.",
                        "Modul LoRa mengirim data ke gateway.",
                        "Panel surya kecil mengisi baterai pada siang hari.",
                    ),
                ),
                "level": 3,
            },
            {
                **section(
                    "lunak",
                    "Perangkat Lunak",
                    items(
                        "lunak-1",
                        "Server menyimpan data setiap simpul.",
                        "Halaman web menampilkan grafik harian.",
                        "Pemberitahuan dikirim lewat aplikasi pesan.",
                    ),
                ),
                "level": 3,
            },
        ),
        chapter(
            "jadwal",
            "closing",
            "Jadwal dan Anggaran",
            section(
                "jadwal-kerja",
                "Jadwal Pengerjaan",
                text(
                    "jadwal-1", "Pengerjaan berlangsung empat bulan seperti pada [#tabel-jadwal]."
                ),
                {
                    "type": "table",
                    "id": "tabel-jadwal",
                    "caption": "Jadwal pengerjaan",
                    "headers": ["Bulan", "Kegiatan"],
                    "rows": [
                        ["1", "Pembelian komponen dan perakitan simpul"],
                        ["2", "Pembuatan server dan halaman web"],
                        ["3", "Integrasi dan pengujian di kolam"],
                        ["4", "Perbaikan dan penulisan laporan"],
                    ],
                },
            ),
        ),
    ],
    "references": [
        reference(
            "lora",
            "website",
            [],
            "2020",
            "LoRaWAN L2 1.0.4 Specification",
            "",
            organization="LoRa Alliance",
        ),
    ],
}


def save(name: str, content: dict) -> None:
    path = TARGET.with_name(name)
    path.write_text(json.dumps(content, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{name} {path.stat().st_size // 1024} KB")


TARGET.parent.mkdir(parents=True, exist_ok=True)
rssi_chart = sample["chapters"][3]["sections"][1]["blocks"][1]["image"]
TARGET.with_name("contoh-grafik.png").write_bytes(base64.b64decode(rssi_chart.split(",")[1]))
save("contoh.json", sample)
save("contoh-kp.json", internship)
save("contoh-tubes.json", group)
save("contoh-capstone.json", capstone)
print(f"Eksponen {exponent}, throughput turun {loss}%")
