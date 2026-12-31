const STEPS: [title: string, detail: string][] = [
  ["Pilih jenis laporannya", "Bab, sampul, dan margin langsung terpasang."],
  ["Tulis di kertasnya", "Yang kamu lihat sama dengan hasilnya."],
  ["Unduh Word dan slide", "Daftar yang masih kurang selalu terlihat."],
];

/** Tiga langkah dalam satu baris di bawah kotak coba. */
export function HowItWorks() {
  return (
    <ol className="mt-7 grid gap-x-8 gap-y-3 sm:grid-cols-3">
      {STEPS.map(([title, detail], index) => (
        <li key={title} className="flex gap-3">
          <span aria-hidden className="text-3xl leading-none font-bold text-cover tabular-nums">
            {index + 1}
          </span>
          <p className="leading-snug text-soft">
            <strong className="block font-bold text-ink">{title}</strong>
            {detail}
          </p>
        </li>
      ))}
    </ol>
  );
}
