import { Download, Keyboard, LayoutTemplate } from "lucide-react";

const STEPS = [
  {
    icon: Keyboard,
    title: "Tulis isinya",
    detail:
      "Klik kertasnya lalu ketik, tempel teks yang sudah ada, atau buka file Word lamamu. Tiap subbab punya petunjuk singkat.",
  },
  {
    icon: LayoutTemplate,
    title: "Pilih template, lihat langsung",
    detail:
      "Kertas di layar sama dengan hasilnya. Ganti template kapan saja, isi babnya tetap aman.",
  },
  {
    icon: Download,
    title: "Unduh, siap dikumpulkan",
    detail:
      "Daftar yang masih kurang selalu terlihat. Setelah beres, unduh Word, dan PowerPoint kalau perlu presentasi.",
  },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="cara" className="mt-20 sm:mt-28">
      <h2 id="cara" className="text-3xl font-bold tracking-tight">
        Tiga langkah sampai dikumpulkan
      </h2>
      <ol className="mt-6 grid gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, detail }, index) => (
          <li key={title} className="bg-paper p-6">
            <div className="flex items-center justify-between text-soft">
              <Icon aria-hidden className="size-6 text-ink" strokeWidth={1.75} />
              <span className="font-mono text-sm">{index + 1}</span>
            </div>
            <h3 className="mt-8 text-lg font-bold">{title}</h3>
            <p className="mt-1.5 leading-relaxed text-soft">{detail}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
