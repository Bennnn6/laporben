import { generalChapters, hasWriting, newChapter, newSection, openingChapter } from "./draft.ts";
import { blankTable } from "./ready-tables.ts";
import type { BlockType, Chapter, Draft, Identity } from "./types.ts";

export type Campus = Draft["format"]["guideline"];
export type ReportType = Identity["doc_type"];
export type CapstoneDoc = Identity["capstone_doc"];

type Template = {
  label: string;
  hint: string;
  /** Dari mana susunannya, supaya pengguna tahu kapan harus mengecek lagi. */
  note?: string;
  /** Disusun dari dokumen resmi fakultas, bukan kebiasaan umum. */
  official?: boolean;
  format?: Partial<Draft["format"]>;
  front?: Partial<Draft["front_matter"]>;
  chapters: () => Chapter[];
};

export const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  tugas_besar: "Tugas besar",
  makalah: "Makalah",
  praktikum: "Laporan praktikum",
  capstone: "Capstone Design",
  magang: "Kerja praktik atau magang",
  ta: "Tugas akhir",
};
export const CAMPUSES: Campus[] = ["telkom", "umum"];
export const REPORT_TYPES: ReportType[] = [
  "tugas_besar",
  "makalah",
  "praktikum",
  "capstone",
  "magang",
  "ta",
];

/** Subbab yang dibuka dengan tabel berjudul kolom siap pakai. */
const tableSection = (title: string, ready: string) => ({
  ...newSection(title),
  blocks: [blankTable(ready)],
});

const TELKOM = { university: "Universitas Telkom", city: "Bandung" };

const closing = (title = "Penutup", conclusion = "Kesimpulan") =>
  newChapter(title, "closing", [
    newSection(conclusion, "conclusion", "list"),
    newSection("Saran", "suggestion", "list"),
  ]);

const projectChapters = () => [
  openingChapter(),
  newChapter("Dasar Teori", "theory"),
  newChapter("Perancangan", "method", [
    newSection("Alur Pengerjaan", "body", "list"),
    newSection("Rancangan Sistem"),
  ]),
  newChapter("Hasil dan Analisis", "result", [newSection("Hasil"), newSection("Analisis")]),
  closing(),
];

/** Susunan laporan tugas besar mahasiswa S1 Teknik Telekomunikasi. */
const courseworkChapters = () => {
  const [opening, ...rest] = projectChapters();
  opening.sections.push(
    newSection("Batasan Masalah", "body", "list"),
    newSection("Manfaat", "body", "list"),
    newSection("Tahapan Perancangan"),
  );
  return [opening, ...rest.slice(0, -1), closing("Kesimpulan dan Saran")];
};

const paperChapters = () => [
  openingChapter(),
  newChapter("Pembahasan", "result", [newSection("Pokok Bahasan"), newSection("Analisis")]),
  closing(),
];

/** Urutan bagian laporan praktikum Fisika Dasar Telkom University. */
const labChapters = () => [
  newChapter("Tujuan Praktikum", "intro", [newSection("", "objective", "list")]),
  newChapter("Alat dan Bahan", "method", [newSection("", "body", "list")]),
  newChapter("Dasar Teori", "theory"),
  newChapter("Pengolahan Data", "result", [newSection("", "body", "table")]),
  newChapter("Analisis", "result"),
  newChapter("Kesimpulan", "closing", [newSection("", "conclusion", "list")]),
];

/** Empat bab dari Buku Panduan Kerja Praktik FTE Universitas Telkom 2022. */
const internshipChapters = () => [
  newChapter("Pendahuluan", "intro", [
    newSection("Latar Belakang Penugasan", "background"),
    newSection("Lingkup Penugasan"),
    newSection("Target Pemecahan Masalah", "body", "list"),
    newSection("Metode Pelaksanaan"),
    tableSection("Rencana dan Penjadwalan Kerja", "jadwal"),
    newSection("Ringkasan Sistematika Laporan"),
  ]),
  {
    ...newChapter("Profil Institusi Kerja Praktik", "other", [
      newSection("Profil Perusahaan"),
      newSection("Struktur Organisasi", "body", "figure"),
      newSection("Lokasi dan Unit Pelaksanaan Kerja"),
    ]),
    in_slides: false,
  },
  newChapter("Kegiatan Kerja Praktik dan Pembahasan Kritis", "result", [
    newSection("Skematik Umum Sistem"),
    newSection("Kegiatan dan Hasil"),
    newSection("Pembahasan Kritis"),
  ]),
  closing("Simpulan dan Saran", "Simpulan"),
];

const sub = (title: string, first: BlockType = "paragraph") => ({
  ...newSection(title, "body", first),
  level: 3 as const,
});

/** Susunan Format Buku Tugas Akhir FTE Universitas Telkom. */
const thesisChapters = () => [
  newChapter("Pendahuluan", "intro", [
    newSection("Latar Belakang Masalah", "background"),
    newSection("Rumusan Masalah", "problem", "list"),
    newSection("Tujuan dan Manfaat", "objective", "list"),
    newSection("Batasan Masalah", "body", "list"),
    newSection("Metode Penelitian"),
    tableSection("Jadwal Pelaksanaan", "jadwal"),
  ]),
  newChapter("Tinjauan Pustaka", "theory"),
  newChapter("Perancangan Sistem", "method", [
    newSection("Desain Sistem"),
    sub("Diagram Blok", "figure"),
    sub("Fungsi dan Fitur", "list"),
    newSection("Desain Perangkat Keras"),
    newSection("Desain Perangkat Lunak"),
  ]),
  newChapter("Hasil Percobaan dan Analisis", "result", [
    newSection("Hasil Percobaan"),
    newSection("Analisis"),
  ]),
  closing("Kesimpulan dan Saran"),
];

const conclusion = () => newChapter("Kesimpulan", "closing", [newSection("", "conclusion")]);

/** CD-1 sampai CD-3 dari template dokumen FTE, sisanya dari buku pedoman dan buku Capstone. */
const CAPSTONE_CHAPTERS: Record<CapstoneDoc, () => Chapter[]> = {
  "CD-1": () => [
    newChapter("Deskripsi Umum Masalah", "intro", [
      newSection("Latar Belakang Masalah", "background"),
      newSection("Analisis Masalah"),
      sub("Aspek Ekonomi"),
      sub("Aspek Manufakturabilitas"),
      sub("Aspek Keberlanjutan"),
      sub("Aspek Lainnya"),
      newSection("Tujuan Capstone", "objective", "list"),
    ]),
    newChapter("Analisis Solusi yang Ada", "result", [
      newSection(""),
      tableSection("Perbandingan Solusi", "perbandingan-solusi"),
    ]),
    conclusion(),
  ],
  "CD-2": () => [
    newChapter("Dasar Penentuan Spesifikasi", "intro"),
    newChapter("Batasan dan Spesifikasi", "method", [
      newSection("Batasan", "body", "list"),
      tableSection("Spesifikasi", "spesifikasi"),
    ]),
    newChapter("Pengukuran/Verifikasi Spesifikasi", "result", [
      tableSection("Alat dan Cara Pengukuran", "verifikasi"),
    ]),
    conclusion(),
  ],
  "CD-3": () => [
    newChapter("Alternatif Usulan Solusi", "method", [
      newSection("Solusi A"),
      newSection("Solusi B"),
      newSection("Solusi C"),
    ]),
    newChapter("Analisis dan Pemilihan Solusi", "result", [
      newSection("Kriteria Pemilihan", "body", "list"),
      tableSection("Matriks Keputusan", "matriks"),
    ]),
    newChapter("Desain Solusi Terpilih", "method", [
      newSection("Deskripsi Umum Desain", "body", "figure"),
      newSection("Desain Detail"),
      tableSection("Alat dan Bahan", "alat-bahan"),
    ]),
    newChapter("Jadwal dan Anggaran", "closing", [
      tableSection("Jadwal Pengerjaan", "jadwal"),
      tableSection("Rencana Anggaran Biaya", "anggaran"),
    ]),
  ],
  "CD-4": () => [
    newChapter("Implementasi Sistem", "method", [
      newSection("Subsistem 1"),
      newSection("Subsistem 2"),
    ]),
    newChapter("Analisis Pengerjaan Implementasi Sistem", "result"),
    newChapter("Hasil Akhir Sistem", "result"),
    conclusion(),
  ],
  "CD-5": () => [
    newChapter("Skema Pengujian Sistem", "method"),
    newChapter("Proses Pengujian", "method", [
      newSection("Pengujian 1", "body", "list"),
      newSection("Pengujian 2", "body", "list"),
    ]),
    newChapter("Analisis Hasil Pengujian", "result", [
      newSection("Analisis Pengujian 1"),
      newSection("Analisis Pengujian 2"),
    ]),
    conclusion(),
  ],
  buku: () => [
    newChapter("Usulan Gagasan", "intro", [
      newSection("Latar Belakang Masalah", "background"),
      newSection("Informasi Pendukung Masalah"),
      newSection("Analisis Umum"),
      sub("Aspek Ekonomi"),
      sub("Aspek Manufakturabilitas"),
      newSection("Kebutuhan yang Harus Dipenuhi", "body", "list"),
      newSection("Solusi Sistem yang Diusulkan"),
      sub("Karakteristik Produk"),
      sub("Skenario Penggunaan"),
      newSection("Kesimpulan dan Ringkasan CD-1"),
    ]),
    newChapter("Desain Konsep Solusi", "method", [
      newSection("Spesifikasi Produk", "body", "table"),
      newSection("Verifikasi"),
      newSection("Kesimpulan dan Ringkasan CD-2"),
    ]),
    newChapter("Desain Rancangan Solusi", "method", [
      newSection("Konsep Sistem"),
      sub("Pilihan Sistem"),
      sub("Analisis"),
      sub("Sistem yang akan Dikembangkan"),
      newSection("Rencana Desain Sistem"),
      newSection("Pengujian Komponen (Kalibrasi)"),
      tableSection("Jadwal Pengerjaan", "jadwal"),
      newSection("Kesimpulan dan Ringkasan CD-3"),
    ]),
    newChapter("Implementasi", "result", [
      newSection("Implementasi Sistem"),
      newSection("Analisis Pengerjaan Implementasi Sistem"),
      newSection("Hasil Akhir Sistem"),
      newSection("Kesimpulan dan Ringkasan CD-4"),
    ]),
    newChapter("Pengujian Sistem", "result", [
      newSection("Skema Pengujian Sistem"),
      newSection("Proses Pengujian"),
      newSection("Analisis Hasil Pengujian"),
      newSection("Kesimpulan dan Ringkasan CD-5"),
    ]),
  ],
};

export const CAPSTONE_DOCS: [CapstoneDoc, string][] = [
  ["CD-1", "CD-1: Usulan Gagasan dan Pemilihan Topik"],
  ["CD-2", "CD-2: Spesifikasi dan Batasan Solusi"],
  ["CD-3", "CD-3: Desain Rancangan Solusi"],
  ["CD-4", "CD-4: Implementasi"],
  ["CD-5", "CD-5: Pengujian, Analisis, dan Laporan Akhir"],
  ["buku", "Buku Tugas Akhir Capstone Design"],
];

/** Aturan tertulis di panduan KP dan template TA. */
const BOOK_FORMAT: Template["format"] = {
  margin: "4-3-3-3",
  font: "times",
  spacing: 1.5,
  citation_style: "ieee",
};
const LISTS = { list_of_figures: true, list_of_tables: true };
const capstone = (doc: CapstoneDoc): Template => ({
  label: "Capstone Design",
  hint: "CD-1 sampai CD-5 dan buku TA",
  official: true,
  note: "Dari template dan pedoman Capstone Design Fakultas Teknik Elektro. Cek versi terbaru di halaman Kelengkapan TA fakultas.",
  format: {
    ...BOOK_FORMAT,
    page_number: "kanan_atas",
    ...(doc === "buku"
      ? { chapter_style: "bab_angka" }
      : { chapter_style: "angka", margin: "2.54" }),
  },
  front:
    doc === "buku"
      ? { approval: true, originality: true, ...LISTS }
      : { approval: true, contents: false },
  chapters: CAPSTONE_CHAPTERS[doc],
});
const COMMON_PRACTICE =
  "Susunan ini mengikuti yang umum dipakai mahasiswa, bukan aturan resmi kampus. Kalau dosen minta format lain, ikuti dosen.";

const TEMPLATES: Record<Campus, Record<Exclude<ReportType, "capstone">, Template>> = {
  telkom: {
    tugas_besar: {
      label: "Tugas besar",
      hint: "Kelompok, lima bab",
      note: "Tampilannya mengikuti contoh laporan tugas besar mahasiswa S1 Teknik Telekomunikasi, bukan aturan resmi kampus. Kalau dosen minta format lain, ikuti dosen.",
      format: { margin: "2.54" },
      front: LISTS,
      chapters: courseworkChapters,
    },
    makalah: {
      label: "Makalah atau tugas",
      hint: "Sendiri atau kelompok, tiga bab",
      note: COMMON_PRACTICE,
      chapters: paperChapters,
    },
    praktikum: {
      label: "Laporan praktikum",
      hint: "Enam bagian bernomor, tanpa bab",
      note: "Urutan bagiannya dari praktikum Fisika Dasar. Kalau labmu punya modul sendiri, ikuti modul itu.",
      format: { chapter_style: "angka" },
      chapters: labChapters,
    },
    magang: {
      label: "Kerja praktik (KP)",
      hint: "Empat bab dan lembar pengesahan",
      official: true,
      note: "Dari Buku Panduan KP Fakultas Teknik Elektro 2022. Cek panduan terbaru di fakultasmu.",
      format: { ...BOOK_FORMAT, page_number: "kanan_atas" },
      front: { approval: true, ...LISTS },
      chapters: internshipChapters,
    },
    ta: {
      label: "Tugas akhir",
      hint: "Dua pembimbing, orisinalitas, abstract",
      official: true,
      note: "Dari Format Buku Tugas Akhir Fakultas Teknik Elektro. Fakultas lain bisa berbeda, jadi cek panduan terbaru.",
      format: { ...BOOK_FORMAT, page_number: "kanan_atas" },
      front: { approval: true, originality: true, ...LISTS },
      chapters: thesisChapters,
    },
  },
  umum: {
    tugas_besar: { label: "Tugas besar", hint: "Kelompok, lima bab", chapters: projectChapters },
    makalah: {
      label: "Makalah",
      hint: "Lima bab dengan tinjauan pustaka",
      chapters: () => generalChapters("Tinjauan Pustaka", "Metodologi"),
    },
    praktikum: {
      label: "Laporan praktikum",
      hint: "Lima bab",
      chapters: () => generalChapters("Dasar Teori", "Metodologi"),
    },
    magang: {
      label: "Laporan magang",
      hint: "Lima bab, tempat magang di sampul",
      chapters: () => generalChapters("Tinjauan Pustaka", "Metodologi Pelaksanaan"),
    },
    ta: {
      label: "Tugas akhir",
      hint: "Dua pembimbing, orisinalitas, abstract",
      note: "Aturan tugas akhir berbeda di tiap kampus. Cocokkan dengan panduanmu.",
      front: { approval: true, originality: true, ...LISTS },
      chapters: thesisChapters,
    },
  },
};

export function templateFor(campus: Campus, type: ReportType, doc: CapstoneDoc = "CD-1"): Template {
  return type === "capstone" ? capstone(doc) : TEMPLATES[campus][type];
}

const current = ({ format, identity }: Draft) =>
  templateFor(format.guideline, identity.doc_type, identity.capstone_doc);

/** Susunan bab kosong untuk jenis laporan draf ini. */
export function chaptersFor(draft: Draft): Chapter[] {
  return current(draft).chapters();
}

export function usesTemplateChapters(draft: Draft): boolean {
  const titles = (chapters: Chapter[]) => chapters.map((chapter) => chapter.title).join("\n");
  return titles(draft.chapters) === titles(chaptersFor(draft));
}

/** Ganti kampus atau jenis laporan. Bab hanya diganti selama belum ada yang ditulis. */
export function applyTemplate(draft: Draft, campus: Campus, type: ReportType): void {
  const { identity } = draft;
  draft.format.guideline = campus;
  identity.doc_type = type;
  const template = current(draft);
  // Margin 2,54 hanya milik dokumen CD dan tugas besar. Pilihan margin lain dibiarkan.
  if (draft.format.margin === "2.54") draft.format.margin = "4-3-3-3";
  Object.assign(draft.format, { page_number: "bawah", chapter_style: "bab" }, template.format);
  Object.assign(
    draft.front_matter,
    {
      approval: false,
      originality: false,
      contents: true,
      list_of_figures: false,
      list_of_tables: false,
    },
    template.front,
  );
  const { slides } = draft;
  if (campus === "telkom" && slides.theme === "akademik" && !slides.accent) slides.theme = "kampus";
  if (campus === "telkom" && !identity.university.trim()) {
    identity.university = TELKOM.university;
    identity.city ||= TELKOM.city;
  } else if (campus === "umum" && identity.university === TELKOM.university) {
    identity.university = "";
    if (identity.city === TELKOM.city) identity.city = "";
  }
  if (!hasWriting(draft)) draft.chapters = template.chapters();
}
