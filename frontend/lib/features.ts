import type { StepId } from "./checks.ts";

/** Kunci tempat fitur di editor, ditulis di elemennya sebagai `data-fitur`. */
export type FeatureId =
  | "identitas"
  | "isi"
  | "gambar"
  | "unduh"
  | "sitasi"
  | "rujuk"
  | "sisip-gambar"
  | "tabel"
  | "rumus"
  | "slide"
  | "file"
  | "unduh-file"
  | "urungkan";

export type Feature = {
  id: string;
  name: string;
  /** Gunanya buat pengguna. */
  use: string;
  /** Letaknya, dengan nama yang tertulis di layar. */
  where: string;
  spot: FeatureId;
  step?: StepId;
};

/** Satu daftar untuk peta di halaman depan dan panduan di editor. */
export const FEATURES: { group: string; items: Feature[] }[] = [
  {
    group: "Menulis",
    items: [
      {
        id: "sitasi",
        name: "Sitasi dan daftar pustaka",
        use: "Cari judul atau tempel DOI. Nomor sitasi dan daftar pustakanya tersusun sendiri dalam IEEE atau APA.",
        where: "Tombol Sitasi di atas kertas",
        spot: "sitasi",
      },
      {
        id: "gambar",
        name: "Gambar, grafik, dan diagram",
        use: "Unggah gambar, atau tulis datanya dan grafiknya langsung jadi.",
        where: "Tombol Gambar di atas kertas",
        spot: "sisip-gambar",
      },
      {
        id: "tabel",
        name: "Tabel siap pakai",
        use: "Pilih tabel anggaran, jadwal, atau hasil uji, lalu isi. Bisa juga ditempel dari Excel.",
        where: "Tombol Tabel di atas kertas",
        spot: "tabel",
      },
      {
        id: "rumus",
        name: "Rumus",
        use: "Ketik rumus biasa seperti a / b. Di Word jadi rumus yang bisa diedit.",
        where: "Tombol Rumus di atas kertas",
        spot: "rumus",
      },
      {
        id: "rujuk",
        name: "Sebut nomor gambar atau tabel",
        use: "Tulisan “Gambar 2.1” di kalimatmu ikut berubah kalau urutannya berubah.",
        where: "Tombol Rujuk di atas kertas",
        spot: "rujuk",
      },
      {
        id: "urungkan",
        name: "Urungkan",
        use: "Kembalikan perubahan terakhir, termasuk bagian yang terhapus.",
        where: "Panah kiri di atas kertas, atau Ctrl+Z",
        spot: "urungkan",
      },
    ],
  },
  {
    group: "Melengkapi",
    items: [
      {
        id: "identitas",
        name: "Sampul dan data diri",
        use: "Isi nama, anggota, dosen, dan logo sekali. Laporan berikutnya terisi sendiri.",
        where: "Langkah 1, Identitas",
        spot: "identitas",
        step: "identitas",
      },
      {
        id: "kurang",
        name: "Daftar yang masih kurang",
        use: "Tekan salah satunya, dan kamu langsung dibawa ke tempat yang perlu diisi.",
        where: "Langkah 2, Isi laporan",
        spot: "isi",
        step: "isi",
      },
      {
        id: "lampiran",
        name: "Semua gambar dan lampiran",
        use: "Lihat gambar yang belum diunggah, dan masukkan banyak foto sekaligus ke lampiran.",
        where: "Langkah 3, Gambar",
        spot: "gambar",
        step: "gambar",
      },
      {
        id: "format",
        name: "Margin, huruf, dan halaman awal",
        use: "Samakan dengan aturan kampusmu, ganti template, atau nyalakan abstrak dan lembar pengesahan.",
        where: "Langkah 4, Format & unduh",
        spot: "unduh",
        step: "unduh",
      },
    ],
  },
  {
    group: "Hasil dan file",
    items: [
      {
        id: "slide",
        name: "Slide presentasi",
        use: "Isinya diambil dari laporanmu. Pilih satu dari tujuh desain, lalu unduh PowerPoint.",
        where: "Tombol Slide di atas layar",
        spot: "slide",
      },
      {
        id: "unduh",
        name: "Unduh",
        use: "Word di halaman laporan, PowerPoint di halaman slide.",
        where: "Tombol hijau di kanan atas",
        spot: "unduh-file",
      },
      {
        id: "file",
        name: "Buka, tempel, dan simpan draf",
        use: "Lanjutkan file Word lama, tempel teks yang sudah ada, atau kirim drafnya ke teman.",
        where: "Menu File di kanan atas",
        spot: "file",
      },
    ],
  },
];

export const findFeature = (id: string) =>
  FEATURES.flatMap(({ items }) => items).find((item) => item.id === id)!;

export function searchFeatures(query: string): typeof FEATURES {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return FEATURES.map(({ group, items }) => ({
    group,
    items: items.filter(({ name, use, where }) => {
      const text = `${name} ${use} ${where}`.toLowerCase();
      return words.every((word) => text.includes(word));
    }),
  })).filter(({ items }) => items.length);
}
