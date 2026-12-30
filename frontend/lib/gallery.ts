import { hasWriting, newChapter, newSection, openingChapter } from "./draft.ts";
import {
  applyTemplate,
  CAPSTONE_DOCS,
  chaptersFor,
  templateFor,
  type Campus,
  type CapstoneDoc,
  type ReportType,
} from "./templates.ts";
import type { BlockType, Chapter, Draft, Section } from "./types.ts";

export type TemplateGroup = "Tugas kuliah" | "Proposal" | "Magang dan kegiatan" | "Tugas akhir" | "Teknis";

export type GalleryItem = {
  id: string;
  name: string;
  /** Kapan template ini dipakai. */
  detail: string;
  group: TemplateGroup;
  type: ReportType;
  doc?: CapstoneDoc;
  /** Nama di sampul. Kosong berarti nama bawaan jenis laporannya. */
  label?: string;
  note?: string;
  format?: Partial<Draft["format"]>;
  front?: Partial<Draft["front_matter"]>;
  chapters?: () => Chapter[];
  /** Kata lain yang mungkin dicari. */
  words?: string;
};

type Role = Chapter["role"];
type Entry = string | [title: string, first: BlockType, role?: Section["role"]];

/** Bab dengan daftar subbabnya. Subbab biasa cukup ditulis judulnya. */
function chapter(title: string, role: Role, ...entries: Entry[]): Chapter {
  return newChapter(
    title,
    role,
    entries.length
      ? entries.map((entry) =>
          typeof entry === "string"
            ? newSection(entry)
            : newSection(entry[0], entry[2] ?? "body", entry[1]),
        )
      : undefined,
  );
}

const list = (title: string): Entry => [title, "list"];
const table = (title: string): Entry => [title, "table"];
const figure = (title: string): Entry => [title, "figure"];
const background: Entry = ["Latar Belakang", "paragraph", "background"];
const goals: Entry = ["Tujuan", "list", "objective"];
const problems: Entry = ["Rumusan Masalah", "list", "problem"];

const closing = (title = "Penutup") =>
  chapter(title, "closing", ["Kesimpulan", "list", "conclusion"], ["Saran", "list", "suggestion"]);

const LISTS = { list_of_figures: true, list_of_tables: true };
const COMMON =
  "Susunan ini yang umum dipakai, bukan aturan resmi kampus. Kalau dosen atau panitia punya format sendiri, ikuti itu.";

const COURSE: GalleryItem[] = [
  {
    id: "tubes",
    name: "Tugas besar",
    detail: "Laporan kelompok lima bab, dari teori sampai analisis",
    group: "Tugas kuliah",
    type: "tugas_besar",
    words: "tubes proyek kelompok",
  },
  {
    id: "makalah",
    name: "Makalah",
    detail: "Tugas mata kuliah, sendiri atau berkelompok",
    group: "Tugas kuliah",
    type: "makalah",
    words: "paper tugas",
  },
  {
    id: "praktikum",
    name: "Laporan praktikum",
    detail: "Tujuan, alat, data, lalu analisis",
    group: "Tugas kuliah",
    type: "praktikum",
    words: "lab modul percobaan fisika",
  },
  {
    id: "studi-kasus",
    name: "Studi kasus",
    detail: "Membahas satu kejadian nyata dan solusinya",
    group: "Tugas kuliah",
    type: "makalah",
    label: "Studi Kasus",
    words: "case study analisis",
    chapters: () => [
      openingChapter(),
      chapter("Gambaran Kasus", "other", "Profil Objek", "Kronologi Kasus", table("Data Pendukung")),
      chapter("Analisis Kasus", "result", "Penyebab Masalah", "Dampak", "Alternatif Solusi"),
      closing("Kesimpulan dan Saran"),
    ],
  },
  {
    id: "review-jurnal",
    name: "Review jurnal",
    detail: "Ringkasan, kelebihan, dan kekurangan artikel",
    group: "Tugas kuliah",
    type: "makalah",
    label: "Review Jurnal",
    words: "critical review artikel resume paper",
    chapters: () => [
      chapter("Identitas Jurnal", "intro", table("")),
      chapter(
        "Ringkasan Isi Jurnal",
        "result",
        "Latar Belakang dan Tujuan Penelitian",
        "Metode Penelitian",
        "Hasil Penelitian",
      ),
      chapter("Ulasan", "result", list("Kelebihan"), list("Kekurangan"), "Perbandingan dengan Penelitian Lain"),
      chapter("Kesimpulan", "closing", ["", "paragraph", "conclusion"]),
    ],
  },
  {
    id: "observasi",
    name: "Laporan observasi",
    detail: "Hasil pengamatan atau wawancara di lapangan",
    group: "Tugas kuliah",
    type: "makalah",
    label: "Laporan Observasi",
    words: "pengamatan wawancara survei lapangan",
    chapters: () => [
      chapter("Pendahuluan", "intro", background, goals, "Waktu dan Tempat"),
      chapter("Metode Observasi", "method", "Objek Pengamatan", list("Langkah Pengamatan")),
      chapter("Hasil dan Pembahasan", "result", table("Hasil Pengamatan"), "Pembahasan"),
      closing(),
    ],
  },
  {
    id: "resensi-buku",
    name: "Laporan bacaan buku",
    detail: "Isi buku per bab dan pendapatmu",
    group: "Tugas kuliah",
    type: "makalah",
    label: "Laporan Bacaan Buku",
    words: "critical book report resensi resume",
    chapters: () => [
      chapter("Identitas Buku", "intro", table("")),
      chapter("Ringkasan Isi", "result"),
      chapter("Penilaian", "result", list("Kelebihan"), list("Kekurangan")),
      closing(),
    ],
  },
  {
    id: "penelitian-mini",
    name: "Penelitian mini",
    detail: "Lima bab lengkap dengan metode penelitian",
    group: "Tugas kuliah",
    type: "makalah",
    label: "Laporan Penelitian",
    front: LISTS,
    words: "mini riset research kuantitatif kualitatif",
    chapters: () => [
      chapter("Pendahuluan", "intro", background, problems, goals, list("Manfaat")),
      chapter("Tinjauan Pustaka", "theory", "Landasan Teori", "Penelitian Terdahulu"),
      chapter(
        "Metode Penelitian",
        "method",
        "Jenis Penelitian",
        "Populasi dan Sampel",
        "Teknik Pengumpulan Data",
        "Teknik Analisis Data",
      ),
      chapter("Hasil dan Pembahasan", "result", "Hasil", "Pembahasan"),
      closing("Kesimpulan dan Saran"),
    ],
  },
];

const PROPOSALS: GalleryItem[] = [
  {
    id: "proposal-ta",
    name: "Proposal tugas akhir",
    detail: "Tiga bab awal dan jadwal pengerjaan",
    group: "Proposal",
    type: "makalah",
    label: "Proposal Tugas Akhir",
    front: LISTS,
    words: "skripsi sempro seminar proposal",
    chapters: () => [
      chapter(
        "Pendahuluan",
        "intro",
        background,
        problems,
        goals,
        list("Batasan Masalah"),
        list("Manfaat"),
      ),
      chapter("Tinjauan Pustaka", "theory", "Penelitian Terkait", "Dasar Teori"),
      chapter(
        "Metodologi",
        "method",
        list("Tahapan Penelitian"),
        figure("Diagram Alir"),
        "Rancangan Sistem",
        "Skenario Pengujian",
        table("Jadwal Pelaksanaan"),
      ),
    ],
  },
  {
    id: "proposal-pkm",
    name: "Proposal PKM",
    detail: "Program Kreativitas Mahasiswa, empat bab",
    group: "Proposal",
    type: "makalah",
    label: "Proposal Program Kreativitas Mahasiswa",
    note: "Mengikuti susunan empat bab, spasi 1,15, dan margin 4-3-3-3 di pedoman PKM. Isi tiap bidang berbeda dan pedomannya diperbarui tiap tahun, jadi cocokkan lagi sebelum mengirim.",
    format: { spacing: 1.15, chapter_style: "bab_angka", page_number: "kanan_atas" },
    words: "pimnas belmawa riset",
    chapters: () => [
      chapter("Pendahuluan", "intro", background, goals, list("Luaran yang Diharapkan"), list("Manfaat")),
      chapter("Tinjauan Pustaka", "theory"),
      chapter("Metode Pelaksanaan", "method"),
      chapter("Biaya dan Jadwal Kegiatan", "closing", table("Anggaran Biaya"), table("Jadwal Kegiatan")),
    ],
  },
  {
    id: "proposal-kegiatan",
    name: "Proposal kegiatan",
    detail: "Acara himpunan, UKM, atau kepanitiaan",
    group: "Proposal",
    type: "makalah",
    label: "Proposal Kegiatan",
    front: { approval: true },
    words: "acara event sponsor himpunan panitia",
    chapters: () => [
      chapter("Pendahuluan", "intro", background, "Nama dan Tema Kegiatan", goals, "Sasaran"),
      chapter(
        "Pelaksanaan Kegiatan",
        "method",
        "Waktu dan Tempat",
        table("Susunan Acara"),
        table("Susunan Panitia"),
      ),
      chapter("Rencana Anggaran", "result", table("Sumber Dana"), table("Rencana Pengeluaran")),
      chapter("Penutup", "closing"),
    ],
  },
  {
    id: "proposal-bisnis",
    name: "Proposal bisnis",
    detail: "Ide usaha, pasar, dan hitungan modal",
    group: "Proposal",
    type: "makalah",
    label: "Proposal Bisnis",
    words: "usaha kewirausahaan business plan startup",
    chapters: () => [
      chapter("Pendahuluan", "intro", background, "Deskripsi Usaha", list("Visi dan Misi")),
      chapter("Analisis Pasar", "result", "Target Pasar", table("Analisis Pesaing"), table("Analisis SWOT")),
      chapter("Strategi Usaha", "method", "Produk dan Harga", "Strategi Pemasaran", list("Proses Produksi")),
      chapter("Rencana Keuangan", "result", table("Modal Awal"), table("Proyeksi Pendapatan"), "Titik Impas"),
      chapter("Penutup", "closing"),
    ],
  },
];

const FIELD: GalleryItem[] = [
  {
    id: "kp",
    name: "Kerja praktik atau magang",
    detail: "Profil perusahaan, kegiatan, dan pengesahan",
    group: "Magang dan kegiatan",
    type: "magang",
    words: "kp pkl internship",
  },
  {
    id: "kunjungan",
    name: "Kunjungan industri",
    detail: "Hasil kunjungan ke perusahaan atau pabrik",
    group: "Magang dan kegiatan",
    type: "makalah",
    label: "Laporan Kunjungan Industri",
    words: "study tour studi ekskursi",
    chapters: () => [
      chapter("Pendahuluan", "intro", background, goals, "Waktu dan Tempat"),
      chapter("Profil Perusahaan", "other", "Sejarah Singkat", "Bidang Usaha", figure("Struktur Organisasi")),
      chapter("Hasil Kunjungan", "result", table("Rangkaian Kegiatan"), "Proses yang Diamati", "Pembahasan"),
      closing(),
    ],
  },
  {
    id: "lpj",
    name: "Laporan pertanggungjawaban (LPJ)",
    detail: "Hasil acara, realisasi dana, dan evaluasi",
    group: "Magang dan kegiatan",
    type: "makalah",
    label: "Laporan Pertanggungjawaban Kegiatan",
    front: { approval: true, list_of_tables: true },
    words: "acara himpunan panitia ormawa",
    chapters: () => [
      chapter("Pendahuluan", "intro", background, goals, "Sasaran"),
      chapter(
        "Pelaksanaan Kegiatan",
        "result",
        "Waktu dan Tempat",
        "Peserta",
        table("Susunan Acara"),
        table("Susunan Panitia"),
        figure("Dokumentasi"),
      ),
      chapter("Realisasi Anggaran", "result", table("Pemasukan"), table("Pengeluaran")),
      chapter("Evaluasi", "result", list("Kendala"), list("Rekomendasi")),
      chapter("Penutup", "closing"),
    ],
  },
  {
    id: "kkn",
    name: "KKN dan pengabdian masyarakat",
    detail: "Program kerja di desa atau komunitas",
    group: "Magang dan kegiatan",
    type: "makalah",
    label: "Laporan Pengabdian Masyarakat",
    front: { approval: true, ...LISTS },
    words: "kuliah kerja nyata desa abdimas",
    chapters: () => [
      chapter("Pendahuluan", "intro", "Analisis Situasi", list("Permasalahan"), goals),
      chapter("Profil Wilayah", "other", "Lokasi", "Kondisi Masyarakat"),
      chapter("Pelaksanaan Program", "method", table("Program Kerja"), table("Jadwal Kegiatan"), "Metode Pelaksanaan"),
      chapter("Hasil dan Evaluasi", "result", "Hasil Program", list("Kendala"), figure("Dokumentasi")),
      closing(),
    ],
  },
];

const FINAL: GalleryItem[] = [
  {
    id: "ta",
    name: "Tugas akhir atau skripsi",
    detail: "Buku lengkap dengan pengesahan dan orisinalitas",
    group: "Tugas akhir",
    type: "ta",
    words: "skripsi thesis buku ta",
  },
  ...CAPSTONE_DOCS.map(
    ([doc, name]): GalleryItem => ({
      id: doc === "buku" ? "capstone-buku" : `capstone-${doc.toLowerCase()}`,
      name: doc === "buku" ? "Buku Capstone Design" : `Capstone ${doc}`,
      detail: doc === "buku" ? "Gabungan CD-1 sampai CD-5 dalam satu buku" : name.replace(/^CD-\d: /, ""),
      group: "Tugas akhir",
      type: "capstone",
      doc,
      words: "telkom fte dokumen cd",
    }),
  ),
];

const TECHNICAL: GalleryItem[] = [
  {
    id: "aplikasi",
    name: "Pembuatan aplikasi",
    detail: "Kebutuhan, rancangan, sampai pengujian aplikasi",
    group: "Teknis",
    type: "tugas_besar",
    label: "Laporan Proyek Aplikasi",
    front: LISTS,
    words: "software web mobile rpl sdlc basis data",
    chapters: () => [
      chapter("Pendahuluan", "intro", background, problems, goals, list("Batasan Masalah")),
      chapter("Landasan Teori", "theory"),
      chapter(
        "Analisis dan Perancangan",
        "method",
        list("Kebutuhan Fungsional"),
        list("Kebutuhan Nonfungsional"),
        figure("Diagram Use Case"),
        figure("Rancangan Basis Data"),
        figure("Rancangan Antarmuka"),
      ),
      chapter("Implementasi dan Pengujian", "result", "Implementasi", table("Hasil Pengujian"), "Pembahasan"),
      closing("Kesimpulan dan Saran"),
    ],
  },
  {
    id: "skpl",
    name: "Spesifikasi kebutuhan (SKPL)",
    detail: "Dokumen kebutuhan perangkat lunak",
    group: "Teknis",
    type: "makalah",
    label: "Spesifikasi Kebutuhan Perangkat Lunak",
    format: { chapter_style: "angka" },
    words: "srs software requirement rpl",
    chapters: () => [
      chapter("Pendahuluan", "intro", "Tujuan Dokumen", "Lingkup Produk", table("Daftar Istilah")),
      chapter(
        "Deskripsi Umum",
        "other",
        "Perspektif Produk",
        list("Fungsi Produk"),
        table("Karakteristik Pengguna"),
        list("Batasan"),
      ),
      chapter(
        "Kebutuhan Khusus",
        "result",
        "Antarmuka Eksternal",
        table("Kebutuhan Fungsional"),
        table("Kebutuhan Nonfungsional"),
        figure("Diagram Use Case"),
      ),
    ],
  },
  {
    id: "jaringan",
    name: "Perancangan jaringan",
    detail: "Data wilayah, perhitungan, dan simulasi",
    group: "Teknis",
    type: "tugas_besar",
    label: "Laporan Perancangan Jaringan",
    front: LISTS,
    words: "telekomunikasi 4g 5g seluler fiber coverage capacity siskomsel",
    chapters: () => [
      chapter("Pendahuluan", "intro", background, problems, goals, list("Batasan Masalah")),
      chapter("Dasar Teori", "theory"),
      chapter("Data dan Tahapan Perancangan", "method", "Profil Wilayah", list("Tahapan Perancangan"), table("Parameter Perancangan")),
      chapter("Hasil Perancangan", "result", "Perhitungan Cakupan", "Perhitungan Kapasitas", figure("Hasil Simulasi"), "Analisis"),
      closing("Kesimpulan dan Saran"),
    ],
  },
  {
    id: "iot",
    name: "Alat dan IoT",
    detail: "Perangkat keras, program, dan pengujian alat",
    group: "Teknis",
    type: "tugas_besar",
    label: "Laporan Perancangan Alat",
    front: LISTS,
    words: "arduino esp32 mikrokontroler sensor elektronika embedded",
    chapters: () => [
      chapter("Pendahuluan", "intro", background, problems, goals, list("Batasan Masalah")),
      chapter("Dasar Teori", "theory"),
      chapter(
        "Perancangan Alat",
        "method",
        figure("Diagram Blok"),
        table("Alat dan Bahan"),
        figure("Rangkaian Perangkat Keras"),
        "Perancangan Perangkat Lunak",
      ),
      chapter("Pengujian dan Analisis", "result", table("Pengujian Sensor"), "Pengujian Sistem", "Analisis"),
      closing("Kesimpulan dan Saran"),
    ],
  },
  {
    id: "analisis-data",
    name: "Analisis data dan machine learning",
    detail: "Dataset, model, lalu hasil evaluasinya",
    group: "Teknis",
    type: "tugas_besar",
    label: "Laporan Analisis Data",
    front: LISTS,
    words: "python data science klasifikasi deep learning ai kaggle statistik",
    chapters: () => [
      chapter("Pendahuluan", "intro", background, problems, goals),
      chapter("Tinjauan Pustaka", "theory"),
      chapter("Metodologi", "method", table("Dataset"), list("Pengolahan Awal Data"), "Pemilihan Model", "Metrik Evaluasi"),
      chapter("Hasil dan Pembahasan", "result", figure("Eksplorasi Data"), table("Hasil Evaluasi Model"), "Pembahasan"),
      closing("Kesimpulan dan Saran"),
    ],
  },
  {
    id: "kosong",
    name: "Kertas kosong",
    detail: "Satu bab tanpa subbab, susun sendiri",
    group: "Teknis",
    type: "makalah",
    label: "Laporan",
    words: "blank bebas custom",
    chapters: () => [chapter("Pendahuluan", "intro")],
  },
];

export const GALLERY: GalleryItem[] = [...COURSE, ...PROPOSALS, ...FIELD, ...FINAL, ...TECHNICAL];
export const GROUPS = [...new Set(GALLERY.map((item) => item.group))];

export const findTemplate = (id: string) => GALLERY.find((item) => item.id === id);

export function searchTemplates(query: string): GalleryItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return GALLERY.filter((item) => {
    const text = `${item.name} ${item.detail} ${item.group} ${item.words ?? ""}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export function noteFor(item: GalleryItem, campus: Campus): string {
  return item.note ?? (item.chapters ? COMMON : (templateFor(campus, item.type, item.doc).note ?? COMMON));
}

/** Pakai template pada draf. Bab yang sudah berisi tulisan tidak diganti. */
export function putTemplate(draft: Draft, item: GalleryItem, campus: Campus): void {
  const written = hasWriting(draft);
  if (item.doc) draft.identity.capstone_doc = item.doc;
  applyTemplate(draft, campus, item.type);
  draft.identity.doc_label = item.label ?? "";
  Object.assign(draft.format, item.format);
  Object.assign(draft.front_matter, item.front);
  if (!written) draft.chapters = item.chapters?.() ?? chaptersFor(draft);
}
