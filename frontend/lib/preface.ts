import type { Draft } from "./types.ts";

const LABELS: Partial<Record<Draft["identity"]["doc_type"], string>> = {
  ta: "buku tugas akhir",
  capstone: "dokumen capstone design",
  magang: "laporan kerja praktik",
  makalah: "makalah",
};

/** Kata pengantar awal dari data sampul. Bagian dalam kurung siku diganti pengguna. */
export function starterPreface({ identity }: Draft): string {
  const kind = identity.doc_label.toLowerCase() || LABELS[identity.doc_type] || "laporan";
  const group = identity.doc_type !== "ta" && identity.members.some((member) => member.name.trim());
  const we = group ? "kami" : "penulis";
  const title = identity.title.trim() || "[judul laporan]";
  const purpose =
    identity.course.trim() && identity.doc_type !== "magang"
      ? `Laporan ini disusun untuk memenuhi tugas mata kuliah ${identity.course.trim()}.`
      : "Laporan ini disusun untuk [tujuan penyusunan].";
  const lecturer = identity.supervisor.trim() || "[nama dosen]";
  return [
    `Puji syukur ${we} panjatkan ke hadirat Tuhan Yang Maha Esa, karena atas rahmat-Nya ${kind} berjudul “${title}” dapat diselesaikan. ${purpose}`,
    `Terima kasih ${we} sampaikan kepada ${lecturer} atas arahan selama pengerjaan, serta kepada [pihak lain yang membantu].`,
    `Laporan ini masih memiliki kekurangan, sehingga kritik dan saran dari pembaca sangat ${we} harapkan. Semoga isinya bermanfaat.`,
  ].join("\n");
}
