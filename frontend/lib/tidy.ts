import type { Draft } from "./types.ts";

/** Kata yang sering salah tulis di laporan, dengan bentuk bakunya di KBBI. */
const WORDS: Record<string, string> = {
  analisa: "analisis",
  menganalisa: "menganalisis",
  dianalisa: "dianalisis",
  hipotesa: "hipotesis",
  sintesa: "sintesis",
  diagnosa: "diagnosis",
  resiko: "risiko",
  beresiko: "berisiko",
  praktek: "praktik",
  aktifitas: "aktivitas",
  efektifitas: "efektivitas",
  kreatifitas: "kreativitas",
  produktifitas: "produktivitas",
  sensitifitas: "sensitivitas",
  konektifitas: "konektivitas",
  aktip: "aktif",
  kwalitas: "kualitas",
  kwantitas: "kuantitas",
  frekwensi: "frekuensi",
  kuisioner: "kuesioner",
  standarisasi: "standardisasi",
  sistim: "sistem",
  metoda: "metode",
  tehnik: "teknik",
  tehnologi: "teknologi",
  obyek: "objek",
  obyektif: "objektif",
  subyek: "subjek",
  jadual: "jadwal",
  ijin: "izin",
  nomer: "nomor",
  konkrit: "konkret",
  karir: "karier",
  silahkan: "silakan",
  merubah: "mengubah",
  dirubah: "diubah",
  kordinasi: "koordinasi",
  kordinat: "koordinat",
  prosentase: "persentase",
  detil: "detail",
  interprestasi: "interpretasi",
  pebruari: "Februari",
  nopember: "November",
  disini: "di sini",
  disana: "di sana",
  disitu: "di situ",
  dimana: "di mana",
  diatas: "di atas",
  dibawah: "di bawah",
  didalam: "di dalam",
  diluar: "di luar",
  diantara: "di antara",
  disamping: "di samping",
  disekitar: "di sekitar",
  kedalam: "ke dalam",
  keatas: "ke atas",
  kebawah: "ke bawah",
};
const VERBS =
  "lakukan|gunakan|buat|sebabkan|butuhkan|hasilkan|peroleh|dapatkan|ukur|uji|pakai|tampilkan|simpan|kirim|terima|hitung|jelaskan|tentukan|pasang|terapkan|rancang|kembangkan";
for (const verb of VERBS.split("|")) WORDS[`di ${verb}`] = `di${verb}`;

const PATTERN = new RegExp(
  `(?<![\\p{L}\\p{N}-])(${Object.keys(WORDS)
    .sort((a, b) => b.length - a.length)
    .join("|")})(?![\\p{L}\\p{N}-])`,
  "giu",
);
const SPACES = /(?<=\S) {2,}(?=\S)|(?<=\S) +(?=[,.;:](?:\s|$))/g;
const SPACE_NAME = "spasi berlebih";
/** Rujukan dan sitasi tidak disentuh. */
const PARTS = /(\[[@#][\w-]+\])/;

export type Misspelling = { from: string; to: string; count: number };

/** Jalankan perubahan pada setiap teks yang ditulis pengguna di isi laporan. */
function eachText(draft: Draft, change: (text: string) => string) {
  const whole = (text: string) =>
    text
      .split(PARTS)
      .map((part, index) => (index % 2 ? part : change(part)))
      .join("");
  const front = draft.front_matter;
  for (const field of ["abstract", "preface", "thanks"] as const) front[field] = whole(front[field]);
  for (const chapter of draft.chapters) {
    chapter.title = whole(chapter.title);
    for (const section of chapter.sections) {
      section.title = whole(section.title);
      for (const block of section.blocks) {
        if (block.type === "paragraph") block.text = whole(block.text);
        else if (block.type === "list") block.items = block.items.map(whole);
        else if (block.type !== "equation") {
          block.caption = whole(block.caption);
          if (block.type === "table") {
            block.headers = block.headers.map(whole);
            block.rows = block.rows.map((row) => row.map(whole));
          }
        }
      }
    }
  }
}

export function misspelled(draft: Draft): Misspelling[] {
  const counts = new Map<string, number>();
  const add = (word: string, count = 1) => counts.set(word, (counts.get(word) ?? 0) + count);
  // Gambarnya bisa bermegabita, jadi tidak ikut disalin.
  const light = {
    ...draft,
    front_matter: { ...draft.front_matter },
    chapters: draft.chapters.map((chapter) => ({
      ...chapter,
      sections: chapter.sections.map((section) => ({
        ...section,
        blocks: section.blocks.map((block) => ({ ...block })),
      })),
    })),
  };
  eachText(light, (text) => {
    for (const [word] of text.matchAll(PATTERN)) add(word.toLowerCase());
    const spaces = text.match(SPACES)?.length;
    if (spaces) add(SPACE_NAME, spaces);
    return text;
  });
  return [...counts].map(([from, count]) => ({
    from,
    to: from === SPACE_NAME ? "satu spasi" : WORDS[from],
    count,
  }));
}

/** Ganti ke bentuk baku. Tanpa `only`, semuanya diganti. */
export function fixWords(draft: Draft, only?: string): void {
  eachText(draft, (text) => {
    const fixed = text.replace(PATTERN, (word) => {
      const from = word.toLowerCase();
      if (only && only !== from) return word;
      const to = WORDS[from];
      if (word.length > 1 && word === word.toUpperCase()) return to.toUpperCase();
      return word[0] === word[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to;
    });
    return only && only !== SPACE_NAME
      ? fixed
      : fixed.replace(SPACES, (match, at: number) =>
          /[,.;:]/.test(fixed[at + match.length]) ? "" : " ",
        );
  });
}
