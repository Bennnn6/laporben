import { newChapter, newSection } from "./draft.ts";
import { parseDraft, properName, type Imported } from "./import.ts";
import { applyTemplate, type ReportType } from "./templates.ts";
import type { Draft } from "./types.ts";
import type { WordFile, WordImage } from "./word.ts";

export type OpenedWord = {
  draft: Draft;
  logo: WordImage | null;
  /** File gambar untuk tiap blok gambar. Diubah menjadi data gambar di browser. */
  pictures: { blockId: string; files: WordImage[] }[];
  /** Hal yang perlu dilihat pengguna setelah file dibuka. */
  notes: string[];
};

const KINDS: [RegExp, ReportType][] = [
  [/DOKUMEN CD|CAPSTONE/i, "capstone"],
  [/TUGAS BESAR|\bTUBES\b/i, "tugas_besar"],
  [/PRAKTIKUM/i, "praktikum"],
  [/KERJA PRAKTIK|KERJA PRAKTEK|MAGANG|INTERNSHIP/i, "magang"],
  [/TUGAS AKHIR|SKRIPSI|TESIS/i, "ta"],
  [/MAKALAH|PAPER|TUGAS/i, "makalah"],
];
const BODY_START =
  /^(?:#\s+(?!(?:daftar|kata|abstra[ck]t?|lembar|ucapan|halaman|pernyataan)\b)|bab\s+(?:[ivxlc]+|\d+)\b(?!.*(?:\.{3}|\t)))/i;
const FRONT_TITLE =
  /^(?:#+\s*)?(abstrak|abstract|kata pengantar|ucapan terima kasih|lembar pengesahan|halaman pengesahan|(?:lembar |halaman )?pernyataan.*|daftar isi|daftar gambar|daftar tabel)\b/i;
const AFTER_TITLE =
  /^(?:di\s?susun|oleh\b|di\s?ajukan|laporan ini|untuk memenuhi|nama\b|dosen|pembimbing|kelompok|kelas|\[\[|\||program studi|prodi|fakultas|universitas)/i;
const NUMBER = /\b\d{8,15}\b/;
const LECTURER = /dosen|pembimbing|asisten|nip\b|nidn|kode dosen/i;

const cells = (line: string) =>
  line.startsWith("|")
    ? line
        .slice(1, -1)
        .split("|")
        .map((cell) => cell.trim())
        .join(" ")
    : line;
const unmarked = (text: string) => text.replace(/\*/g, "").trim();
const isCaps = (text: string) => !/\p{Ll}/u.test(text);
const named = (text: string) => (isCaps(text) ? properName(text) : text);

/** Nama dan NIM, baik sebaris maupun di baris terpisah. */
function readAuthors(lines: string[]) {
  const people: { name: string; student_id: string }[] = [];
  lines.forEach((line, index) => {
    const number = NUMBER.exec(line)?.[0];
    if (!number || LECTURER.test(line) || LECTURER.test(lines[index - 1] ?? "")) return;
    const clean = (text = "") =>
      text
        .replace(number, "")
        .replace(/\bnama\s*:|\b(?:nim|npm|nrp)\b/gi, "")
        .replace(/^\s*\d+[.)]\s*/, "")
        .replace(/[^\p{L}\s.,'’-]/gu, " ")
        .replace(/\s+/g, " ")
        .replace(/^[\s.,-]+|[\s,-]+$/g, "");
    const before = lines[index - 1] ?? "";
    const name =
      clean(line) || (NUMBER.test(before) || AFTER_TITLE.test(before) ? "" : clean(before));
    if (name) people.push({ name: named(name), student_id: number });
  });
  return people;
}

function readCover(draft: Draft, raw: string[]) {
  const { identity } = draft;
  const lines = raw
    .map((line) =>
      cells(line)
        .replace(/^#+\s*/, "")
        .trim(),
    )
    .filter(Boolean);
  const plain = lines.map(unmarked);
  const kindAt = plain.findIndex((line) => KINDS.some(([pattern]) => pattern.test(line)));

  const course = plain.map((line) => /mata kuliah\s*:?\s*(.+)$/i.exec(line)?.[1]).find(Boolean);
  if (course) identity.course = course.replace(/[.:]$/, "");

  const title: string[] = [];
  const start = kindAt === -1 || plain[kindAt].length > 40 ? 0 : kindAt + 1;
  for (const line of lines.slice(start)) {
    if (AFTER_TITLE.test(line)) {
      if (title.length) break;
      continue;
    }
    if (line.startsWith("[[")) continue;
    title.push(line);
  }
  // Tugas kuliah biasanya menulis nama mata kuliah di atas judul.
  const coursework = !["ta", "capstone", "magang"].includes(identity.doc_type);
  if (coursework && !course && title.length > 1 && unmarked(title[0]).split(" ").length <= 5)
    identity.course = unmarked(title.shift()!);
  identity.title = title
    .join(" ")
    .replace(/^["“]|["”]$/g, "")
    .slice(0, 300);

  const people = readAuthors(plain);
  const by = plain.findIndex((line) => /^(?:di\s?susun )?oleh\b/i.test(line));
  if (!people.length && plain[by + 1] && by !== -1)
    people.push({ name: named(plain[by + 1]), student_id: "" });
  if (people.length) {
    [{ name: identity.author, student_id: identity.student_id }] = people;
    identity.members = people.slice(1, 10);
  }

  const find = (pattern: RegExp) => plain.find((line) => pattern.test(line)) ?? "";
  identity.study_program = named(
    find(/^(?:program studi|prodi)\b/i).replace(/^(?:program studi|prodi)\s*:?\s*/i, ""),
  );
  identity.faculty = named(find(/^fakultas\b/i));
  identity.university = named(
    find(/^(?:universitas|institut|politeknik|sekolah tinggi)\b|\buniversity$/i),
  );
  identity.class_name = /^kelas\s*:?\s*(.+)$/i.exec(find(/^kelas\b/i))?.[1] ?? "";
  identity.group_name = named(find(/^kelompok\b/i));
  const lecturer = plain.findIndex((line) => /^(?:dosen|pembimbing)/i.test(line));
  if (lecturer !== -1)
    identity.supervisor = (
      /:\s*(\S.+)$/.exec(plain[lecturer])?.[1] ??
      plain[lecturer + 1] ??
      ""
    ).slice(0, 300);
  const year = plain.map((line) => /(?:^|\s)((?:19|20)\d{2})$/.exec(line)?.[1]).filter(Boolean);
  if (year.length) identity.year = +year.at(-1)!;
}

const SIGN_OFF = /^(?:(?:tim )?penulis|penyusun|[\p{L} ]+,\s*\d{1,2}\s+\p{L}+\s+\d{4})$/iu;

function readFront(draft: Draft, lines: string[]) {
  const front = draft.front_matter;
  const parts = new Map<string, string[]>();
  let current: string[] | null = null;
  for (const line of lines) {
    const found = FRONT_TITLE.exec(line);
    if (found && unmarked(line).length < 60) parts.set(found[1].toLowerCase(), (current = []));
    else if (line.trim()) current?.push(line.trim());
  }
  const has = (pattern: RegExp) => [...parts.keys()].some((title) => pattern.test(title));
  front.approval = has(/pengesahan/);
  front.originality = has(/pernyataan/);
  front.list_of_figures = has(/daftar gambar/);
  front.list_of_tables = has(/daftar tabel/);
  front.contents ||= has(/daftar isi/);

  const prose = (title: string, words: RegExp): [string, string] => {
    const body = parts.get(title) ?? [];
    const at = body.findIndex((line) => words.test(line));
    const keywords = at === -1 ? "" : unmarked(body[at]).replace(words, "");
    const kept = body.filter((line, index) => index !== at && !line.startsWith("[["));
    return [kept.join("\n").slice(0, 20_000), keywords.replace(/\.$/, "").slice(0, 300)];
  };
  [front.abstract, front.keywords] = prose("abstrak", /^\**kata kunci\**\s*:\s*/i);
  [front.abstract_en, front.keywords_en] = prose("abstract", /^\**key ?words\**\s*:\s*/i);
  const letter = (title: string) => {
    const body = parts.get(title) ?? [];
    const end = body.findIndex((line) => SIGN_OFF.test(unmarked(line)));
    return (end === -1 ? body : body.slice(0, end)).join("\n").slice(0, 20_000);
  };
  front.preface = letter("kata pengantar");
  front.thanks = letter("ucapan terima kasih");
}

const near = (value: number, wanted: number) => Math.abs(value - wanted) < 0.2;

function readFormat(draft: Draft, { margins, font, line }: WordFile["page"], lines: string[]) {
  const [top, right, bottom, left] = margins;
  const even = near(top, right) && near(right, bottom);
  if (even && near(right, 2.54) && near(left, 2.54)) draft.format.margin = "2.54";
  else if (even && near(right, 3))
    draft.format.margin = near(left, 3)
      ? "3-3-3-3"
      : near(left, 4)
        ? "4-3-3-3"
        : draft.format.margin;
  if (font) draft.format.font = /arial|helvetica|calibri/i.test(font) ? "arial" : "times";
  if (line) draft.format.spacing = line < 1.3 ? 1.15 : 1.5;
  if (lines.some((text) => /^(?:#\s+)?bab\s+\d+\b/i.test(text)))
    draft.format.chapter_style = "bab_angka";
}

/** Susun draf baru dari file Word. `base` adalah draf kosong berisi pengaturan bawaan. */
export function draftFromWord(file: WordFile, base: Draft): OpenedWord {
  const draft = structuredClone(base);
  const notes: string[] = [];
  const found = file.lines.findIndex((line) => BODY_START.test(line));
  const opening = file.lines.slice(0, found === -1 ? 0 : found);
  const firstPart = opening.findIndex((line) => FRONT_TITLE.test(line));
  const cover = opening.slice(0, firstPart === -1 ? opening.length : firstPart).slice(0, 60);

  const coverText = cover.map(unmarked);
  const kind = KINDS.find(([pattern]) => coverText.some((line) => pattern.test(line)));
  const telkom = coverText.some((line) => /telkom/i.test(line));
  const type = kind?.[1] ?? "makalah";
  const doc = coverText.map((line) => /\bCD-?([1-5])\b/i.exec(line)?.[1]).find(Boolean);
  if (type === "capstone") draft.identity.capstone_doc = doc ? (`CD-${doc}` as "CD-1") : "buku";
  applyTemplate(draft, telkom || type === "capstone" ? "telkom" : "umum", type);
  readCover(draft, cover);
  readFront(draft, opening.slice(firstPart === -1 ? opening.length : firstPart));
  readFormat(draft, file.page, file.lines);

  // Judul bawaan tidak dipakai menebak, supaya isi file tidak salah dikira judul.
  const blank = { ...draft, chapters: [] };
  let imported: Imported = parseDraft(file.lines.join("\n"), blank);
  if (!imported.chapters.length) {
    imported = parseDraft(["# Isi Laporan", ...file.lines].join("\n"), blank);
    notes.push(
      "Judul bab tidak ditemukan, jadi semua isi masuk ke satu bab. Pakai gaya Heading di Word, atau pindahkan isinya di sini.",
    );
  }
  draft.chapters = imported.chapters.slice(0, 20).map((chapter) => ({
    ...chapter,
    title: chapter.title.slice(0, 300),
    sections: (chapter.sections.length ? chapter.sections : [newSection("")])
      .slice(0, 60)
      .map((section) => ({
        ...section,
        title: unmarked(section.title).slice(0, 300),
        blocks: section.blocks.slice(0, 300),
      })),
  }));
  if (!draft.chapters.length) draft.chapters = [newChapter("Isi Laporan")];
  draft.references = imported.references.slice(0, 100);
  if (draft.references.length)
    draft.format.citation_style = file.lines.some((line) => /\[\d{1,3}\]/.test(line))
      ? "ieee"
      : "apa";
  if (!draft.identity.title) notes.push("Judul laporan belum terbaca. Isi di langkah Identitas.");
  if (!draft.identity.author) notes.push("Nama penulis belum terbaca. Isi di langkah Identitas.");
  if (imported.hasAppendix)
    notes.push("Lampiran belum ikut. Tambahkan dengan tombol Tambah lampiran di bawah daftar isi.");

  const coverImage = cover.map((line) => /^\[\[gambar:(\d+)\]\]$/.exec(line)?.[1]).find(Boolean);
  return {
    draft,
    logo: coverImage ? file.images[+coverImage - 1] : null,
    pictures: imported.pictures.map(({ blockId, images }) => ({
      blockId,
      files: images.map((number) => file.images[number - 1]).filter(Boolean),
    })),
    notes,
  };
}
