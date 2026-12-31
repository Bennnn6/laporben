import { Plus } from "lucide-react";

const QUESTIONS: [question: string, answer: string][] = [
  [
    "Apakah benar gratis dan tanpa akun?",
    "Ya. Buka, tulis, lalu unduh. Tidak ada pendaftaran dan tidak ada tanda air di filenya.",
  ],
  [
    "Apakah LaporBen menuliskan isi laporannya?",
    "Tidak. Isinya tetap tulisanmu. LaporBen mengurus sampul, margin, nomor, daftar isi, sitasi, dan slidenya.",
  ],
  [
    "Format kampusku berbeda, apa bisa?",
    "Bisa. Margin, huruf, spasi, letak nomor halaman, gaya judul bab, dan halaman awal bisa diubah di langkah Format & unduh. Hasilnya file Word biasa, jadi sisanya bisa kamu sesuaikan di Word.",
  ],
  [
    "Laporanku sudah ada di Word. Harus mulai dari awal?",
    "Tidak. Tekan Buka file Word, dan bab, gambar, serta tabelnya dibaca ke editor. Teks biasa juga bisa ditempel.",
  ],
  [
    "Laporanku disimpan di mana?",
    "Di browser yang kamu pakai. Isinya dikirim ke server hanya untuk membuat pratinjau dan file. Kalau mau pindah perangkat atau mengirim ke teman, simpan drafnya lewat menu File.",
  ],
  [
    "Bisa dipakai di HP?",
    "Bisa. Menulis, menambah gambar, sampai mengunduh Word dan PowerPoint. Untuk laporan panjang, laptop tetap lebih nyaman.",
  ],
];

export function Questions() {
  return (
    <section
      aria-labelledby="tanya"
      className="mt-24 grid gap-x-16 gap-y-6 sm:mt-32 lg:grid-cols-[4fr_8fr]"
    >
      <h2 id="tanya" className="scroll-mt-24 text-3xl leading-tight font-bold tracking-tight">
        Yang sering ditanyakan
      </h2>
      <div className="divide-y divide-line border-y border-line">
        {QUESTIONS.map(([question, answer]) => (
          <details key={question} className="group">
            <summary className="flex min-h-14 list-none items-center justify-between gap-4 py-3 text-lg font-semibold hover:text-cover [&::-webkit-details-marker]:hidden">
              {question}
              <Plus
                aria-hidden
                className="size-5 shrink-0 text-cover transition-transform group-open:rotate-45"
              />
            </summary>
            <p className="max-w-[65ch] pb-5 leading-relaxed text-soft">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
