import {
  hasWriting,
  isFilled,
  newBlock,
  newChapter,
  newId,
  newReference,
  newSection,
} from "./draft.ts";
import { parseClipboardTable } from "./table.ts";
import type { Block, Chapter, Draft, Reference, Section } from "./types.ts";
import { PIPE } from "./word.ts";

export type Imported = {
  chapters: Chapter[];
  /** Entri daftar pustaka, dicetak persis seperti aslinya. */
  references: Reference[];
  /** Nomor gambar dari file Word untuk tiap blok gambar. */
  pictures: { blockId: string; images: number[] }[];
  /** Lampiran belum punya tempat di LaporBen, jadi dilewati. */
  hasAppendix: boolean;
};

const CHAPTER = /^bab\s+([ivxlc]+|\d+)\b\s*[.:–-]?\s*(.*)$/i;
const SECTION = /^\d+\.\d+(\.\d+)?\.?\s+(\p{Lu}.*)$/u;
const MARKDOWN = /^(#{1,4})\s+(.+)$/;
const LEADING_NUMBER = /^(?:bab\s+(?:[ivxlc]+|\d+)\b\s*[.:–-]?|\d+(?:\.\d+)*\.?)\s+(?=\S)/i;
const CONTENTS_LINE = /(?:\.{3,}|…+|\t)\s*(?:\d+|[ivxlc]+)$/i;
const ORDERED = /^(?:\d{1,2}|[a-z])[.)]\s+(?=\S)/;
const LETTER = /^[a-z][.)]\s+\S/;
const DEEP_HEADING = /^(\d+(?:\.\d+){3,})\.?\s+(?=\*?\p{Lu})/u;
const BULLET = /^(?:[-•*▪◦●–\uf0b7\uf0a7]\s+|o\t)(?=\S)/;
const CAPTION = /^(tabel|gambar)\s+((?:[ivxlc]+|\d+)(?:[.-]\d+)*)\s*[.:]?\s+(.+)$/i;
const IMAGE = /^\[\[gambar:(\d+)\]\]$/;
const DISPLAY = /^\$\$(.+?)\$\$\s*(?:\((\d+(?:\.\d+)*)\))?$/;
const APPENDIX = /^(?:#+\s*)?LAMPIRAN\b|^#+\s*lampiran\b/;
const ENTRY = /^(?:\[(\d{1,3})\]|(\d{1,3})\.)\s*/;
const EQUATION = /^(.*?)\s*\((\d{1,2}\.\d{1,2})\)$/;
const SOURCE = /^sumber\s*:\s*(.+)$/i;
const REFERENCES = /^(?:#+\s*)?daftar (?:pustaka|referensi)$/i;
const FRONT =
  /^(?:#+\s*)?(?:daftar (?:isi|gambar|tabel)|kata pengantar|abstrak|abstract|lembar pengesahan)$/i;
const DIVIDER = /^\|?[\s:|-]+\|?$/;

const key = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Nama prodi, kampus, atau orang yang ditulis dengan huruf besar semua. */
export const properName = (text: string) =>
  tidyTitle(text).replace(/\b(pt|ub|ui)\b/gi, (word) => word.toUpperCase());

/** Judul yang seluruhnya huruf besar dikembalikan ke huruf biasa. Kata berangka seperti ESP32 dibiarkan. */
function tidyTitle(title: string): string {
  const clean = title.trim().replace(/[.:]$/, "");
  if (/\p{Ll}/u.test(clean)) return clean;
  const small = new Set(["dan", "di", "ke", "dari", "yang", "untuk", "pada", "dengan", "terhadap"]);
  return clean
    .toLowerCase()
    .split(/\s+/)
    .map((word, index) => {
      if (/\d/.test(word)) return word.toUpperCase();
      return index && small.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

const CHAPTER_ROLES: [RegExp, Chapter["role"]][] = [
  [/pendahuluan|tujuan praktikum/i, "intro"],
  [/teori|pustaka/i, "theory"],
  [/hasil|pembahasan|analisis|pengujian|implementasi/i, "result"],
  [/metod|rancang|desain|alat/i, "method"],
  [/penutup|kesimpulan|simpulan/i, "closing"],
];
const SECTION_ROLES: [RegExp, Section["role"]][] = [
  [/latar belakang/i, "background"],
  [/rumusan/i, "problem"],
  [/^tujuan/i, "objective"],
  [/^(ke)?simpulan/i, "conclusion"],
  [/^saran/i, "suggestion"],
];
const roleOf = <Role>(roles: [RegExp, Role][], title: string) =>
  roles.find(([pattern]) => pattern.test(title))?.[1];

/** Paragraf dari PDF sering terpotong di tengah kalimat. */
const continues = (previous: string, line: string) =>
  !/[.!?:;]$/.test(previous) && /^\p{Ll}/u.test(line);

function tableRows(line: string): string[] | null {
  if (/^\|.*\|$/.test(line))
    return line
      .slice(1, -1)
      .split("|")
      .map((cell) => cell.trim().replaceAll(PIPE, "|"));
  return parseClipboardTable(line)?.[0] ?? null;
}

/** Pecah teks tempelan menjadi bab. Judul tanpa nomor dikenali dari susunan draf yang sedang dipakai. */
export function parseDraft(source: string, draft: Draft): Imported {
  const chapterTitles = new Set(draft.chapters.map((chapter) => key(chapter.title)));
  const sectionTitles = new Set(
    draft.chapters.flatMap((c) => c.sections.map((s) => key(s.title))).filter(Boolean),
  );
  const chapters: Chapter[] = [];
  let section: Section | null = null;
  let awaitingTitle = false;
  let caption = "";
  let captionLabel = "";
  let gap = false;
  let mode: "isi" | "lewati" | "pustaka" = "isi";
  let hasAppendix = false;
  const entries: { number: number; reference: Reference }[] = [];
  const pictures: Imported["pictures"] = [];
  /** Nomor lama seperti "tabel 2.1" menuju ID bloknya. */
  const labels = new Map<string, string>();

  function openChapter(title: string) {
    const name = tidyTitle(title);
    const chapter = newChapter(name, roleOf(CHAPTER_ROLES, name) ?? "other", []);
    chapters.push(chapter);
    section = null;
    mode = "isi";
    awaitingTitle = !name;
  }

  function openSection(title: string, level: 2 | 3) {
    const name = tidyTitle(title);
    section = { ...newSection(name, roleOf(SECTION_ROLES, name) ?? "body"), level, blocks: [] };
    chapters.at(-1)?.sections.push(section);
  }

  function add(block: Block) {
    if (!section) openSection("", 2);
    section?.blocks.push(block);
  }

  const lines = source
    .replace(/\r/g, "")
    .replace(/\v/g, "\n")
    .replace(/\u00a0/g, " ")
    .split("\n");
  for (const [index, raw] of lines.entries()) {
    const line = raw
      .trim()
      .replace(/\*\*(.+?)\*\*/g, "$1")
      .replace(DEEP_HEADING, "$1 ");
    if (!line) {
      gap = true;
      continue;
    }
    const afterGap = gap;
    gap = false;

    if (REFERENCES.test(line)) {
      mode = "pustaka";
      continue;
    }
    if (APPENDIX.test(line) && (chapters.length || entries.length)) {
      hasAppendix = true;
      mode = "lewati";
      continue;
    }
    if (FRONT.test(line)) {
      mode = "lewati";
      continue;
    }
    const cells = tableRows(line);
    if (CONTENTS_LINE.test(line) && (CHAPTER.test(line) || SECTION.test(line) || mode === "lewati"))
      continue;

    const chapterLine = CHAPTER.exec(line);
    if (chapterLine) {
      openChapter(chapterLine[2]);
      continue;
    }
    if (awaitingTitle) {
      const chapter = chapters[chapters.length - 1];
      chapter.title = tidyTitle(line.replace(/^#+\s*/, ""));
      chapter.role = roleOf(CHAPTER_ROLES, chapter.title) ?? "other";
      awaitingTitle = false;
      continue;
    }

    const heading = MARKDOWN.exec(line);
    const bare = (heading ? heading[2] : line).replace(LEADING_NUMBER, "");
    if (heading?.[1].length === 1 || (!cells && chapterTitles.has(key(bare)))) {
      openChapter(bare);
      continue;
    }
    if (mode === "pustaka") {
      const found = ENTRY.exec(line);
      const text = line.replace(ENTRY, "").trim().slice(0, 2000);
      const last = entries.at(-1);
      // Salinan dari PDF memotong satu entri menjadi beberapa baris.
      if (!found && last && entries[0].number && !afterGap) last.reference.text += ` ${text}`;
      else if (text)
        entries.push({
          number: found ? +(found[1] ?? entries.length + 1) : 0,
          reference: {
            ...newReference([]),
            key: `pustaka-${entries.length + 1}`,
            type: "manual",
            text,
          },
        });
      continue;
    }
    if (!chapters.length || mode === "lewati") continue;

    if (heading) {
      openSection(bare, heading[1].length > 2 ? 3 : 2);
      continue;
    }
    const numbered = SECTION.exec(line);
    if (numbered && line.length <= 120 && !/[.;,]$/.test(line)) {
      openSection(numbered[2], numbered[1] ? 3 : 2);
      continue;
    }
    if (!cells && sectionTitles.has(key(bare))) {
      openSection(bare, 2);
      continue;
    }

    const last: Block | undefined = (section as Section | null)?.blocks.at(-1);
    const formula = EQUATION.exec(line);
    if (formula && !line.startsWith("$$") && (!formula[1] || formula[1].includes("="))) {
      const block = { ...newBlock("equation"), text: formula[1].slice(0, 2000) } as Block;
      labels.set(`persamaan ${formula[2]}`, block.id);
      add(block);
      continue;
    }
    const display = DISPLAY.exec(line);
    if (display) {
      const numbered = Boolean(display[2]);
      const block = { ...newBlock("equation"), text: display[1].slice(0, 2000), numbered } as Block;
      if (numbered) labels.set(`persamaan ${display[2]}`, block.id);
      add(block);
      continue;
    }
    const image = IMAGE.exec(line);
    if (image) {
      // Gambar yang bersebelahan berbagi satu keterangan.
      const joins = last?.type === "figure" && !last.caption;
      const block = joins ? last : newBlock("figure");
      if (!joins) add(block);
      const picture = pictures.find((item) => item.blockId === block.id);
      if (picture) picture.images.push(+image[1]);
      else pictures.push({ blockId: block.id, images: [+image[1]] });
      continue;
    }
    const source = SOURCE.exec(line);
    if (source && (last?.type === "table" || last?.type === "figure") && !last.source) {
      last.source = source[1].slice(0, 300);
      continue;
    }
    const labelled = CAPTION.exec(line);
    if (labelled && line.length <= 160 && !/[.]$/.test(line)) {
      const [, kind, number, title] = labelled;
      const label = `${kind.toLowerCase()} ${number.toLowerCase()}`;
      const following = lines.slice(index + 1).find((next) => next.trim()) ?? "";
      if (kind.toLowerCase() === "gambar") {
        const block = last?.type === "figure" && !last.caption ? last : newBlock("figure");
        if (block !== last) add(block);
        if (block.type === "figure") block.caption = title.slice(0, 300);
        labels.set(label, block.id);
      } else if (last?.type === "table" && !last.caption && !tableRows(following.trim())) {
        last.caption = title.slice(0, 300);
        labels.set(label, last.id);
      } else {
        caption = title.slice(0, 300);
        captionLabel = label;
      }
      continue;
    }
    if (cells && cells.length > 1 && !ORDERED.test(line) && !BULLET.test(line)) {
      if (DIVIDER.test(line)) continue;
      const row = cells.slice(0, 12);
      if (last?.type === "table" && !caption && !afterGap) {
        last.rows.push(last.headers.map((_, index) => row[index] ?? ""));
      } else {
        const block = { ...newBlock("table"), caption, headers: row, rows: [] } as Block;
        if (captionLabel) labels.set(captionLabel, block.id);
        add(block);
        caption = captionLabel = "";
      }
      continue;
    }
    // Huruf yang berdiri sendiri, misalnya "a. Proyeksi", adalah anak judul, bukan daftar.
    const alone =
      LETTER.test(line) &&
      last?.type !== "list" &&
      !LETTER.test(
        lines
          .slice(index + 1)
          .find((next) => next.trim())
          ?.trim() ?? "",
      );
    if (!alone && (ORDERED.test(line) || BULLET.test(line))) {
      const ordered = ORDERED.test(line);
      const item = line.replace(ordered ? ORDERED : BULLET, "");
      if (last?.type === "list" && last.ordered === ordered && last.items.length < 50)
        last.items.push(item);
      else add({ ...newBlock("list"), items: [item], ordered } as Block);
      continue;
    }
    if (last?.type === "paragraph" && !afterGap && continues(last.text, line))
      last.text += ` ${line}`;
    else if (last?.type === "list" && !afterGap && continues(last.items.at(-1) ?? "", line))
      last.items[last.items.length - 1] += ` ${line}`;
    else add({ ...newBlock("paragraph"), text: line } as Block);
  }

  // Judul yang muncul dua kali, misalnya dari daftar isi tanpa nomor halaman, cukup diambil yang berisi.
  const kept = chapters.filter(
    (chapter) =>
      chapter.sections.some((s) => s.blocks.length) ||
      !chapters.some((other) => other !== chapter && key(other.title) === key(chapter.title)),
  );
  // Kode rujukan di kotak teks ikut nomornya, misalnya [#tabel-2-1].
  const byId = new Map([...labels].map(([label, id]) => [id, label.replace(/[^a-z0-9]+/g, "-")]));
  const taken = new Set<string>();
  for (const block of kept.flatMap((c) => c.sections.flatMap((s) => s.blocks))) {
    const name = byId.get(block.id);
    if (!name || taken.has(name)) continue;
    taken.add(name);
    const old = block.id;
    block.id = name;
    for (const [label, id] of labels) if (id === old) labels.set(label, name);
    for (const picture of pictures) if (picture.blockId === old) picture.blockId = name;
  }
  linkMarks(kept, labels, new Map(entries.map(({ number, reference }) => [number, reference.key])));
  return {
    chapters: kept,
    references: entries.map((entry) => entry.reference),
    pictures,
    hasAppendix,
  };
}

function mapTexts(chapters: Chapter[], change: (text: string) => string) {
  for (const block of chapters.flatMap((c) => c.sections.flatMap((s) => s.blocks))) {
    if (block.type === "paragraph") block.text = change(block.text);
    else if (block.type === "list") block.items = block.items.map(change);
    else if (block.type !== "equation") {
      block.caption = change(block.caption);
      block.source = change(block.source);
      if (block.type === "table") {
        block.headers = block.headers.map(change);
        block.rows = block.rows.map((row) => row.map(change));
      }
    }
  }
}

/** Ganti nomor yang diketik manual dengan rujukan, supaya nomornya ikut berubah sendiri. */
function linkMarks(chapters: Chapter[], labels: Map<string, string>, keys: Map<number, string>) {
  keys.delete(0);
  const cite = (whole: string, inside: string) => {
    const numbers = inside.split(/\s*,\s*/).flatMap((part) => {
      const [from, to = from] = part.split(/\s*[-–]\s*/).map(Number);
      return Array.from({ length: Math.max(0, Math.min(to - from, 99)) + 1 }, (_, i) => from + i);
    });
    return numbers.every((number) => keys.has(number))
      ? numbers.map((number) => `[@${keys.get(number)}]`).join(", ")
      : whole;
  };
  mapTexts(chapters, (text) =>
    text
      .replace(/\[(\d{1,3}(?:\s*[,–-]\s*\d{1,3})*)\]/g, cite)
      .replace(
        /\b(gambar|tabel|persamaan)\s+(\(?)((?:[ivxlc]+|\d+)(?:[.-]\d+)*)(\)?)/gi,
        (whole, kind: string, open: string, number: string, close: string) => {
          const id = labels.get(`${kind.toLowerCase()} ${number.toLowerCase()}`);
          const balanced = Boolean(open) === Boolean(close);
          return id ? `[#${id}]${balanced ? "" : close}` : whole;
        },
      ),
  );
}

export const MAX_CHAPTERS = 20;
const hasText = (section: Section) => section.blocks.some(isFilled);

function mergeSections(existing: Section[], incoming: Section[]): Section[] {
  const known = new Map(existing.map((section) => [key(section.title), section]));
  const written = new Set(incoming.map((section) => key(section.title)));
  const untouched = existing.filter(
    (section) => hasText(section) && !written.has(key(section.title)),
  );
  const filled = incoming.map((section) => {
    const match = known.get(key(section.title));
    return {
      ...section,
      role: match?.role ?? section.role,
      blocks: section.blocks.length ? section.blocks : [newBlock("paragraph")],
    };
  });
  return [...untouched, ...filled];
}

/** Masukkan bab hasil impor. Bab yang sudah ada diisi, bab lain tidak disentuh. */
export function importInto(draft: Draft, incoming: Chapter[], references: Reference[] = []): void {
  const rename = (kind: "@" | "#", from: string, to: string) =>
    mapTexts(incoming, (text) => text.replaceAll(`[${kind}${from}]`, `[${kind}${to}]`));
  const used = new Set(
    draft.chapters.flatMap((c) => c.sections.flatMap((s) => s.blocks.map((block) => block.id))),
  );
  for (const block of incoming.flatMap((c) => c.sections.flatMap((s) => s.blocks))) {
    if (!used.has(block.id)) continue;
    const id = newId(block.id);
    rename("#", block.id, id);
    block.id = id;
  }
  const added = references.map((reference) => {
    const same = draft.references.find((r) => r.type === "manual" && r.text === reference.text);
    const clash = draft.references.some((r) => r.key === reference.key);
    return { reference, key: same?.key ?? (clash ? newId("pustaka") : reference.key), same };
  });
  // Lewat nama sementara, supaya pertukaran nomor tidak saling menimpa.
  for (const { reference, key } of added) rename("@", reference.key, `sementara-${key}`);
  mapTexts(incoming, (text) => text.replaceAll("[@sementara-", "[@"));
  for (const { reference, key, same } of added)
    if (!same) draft.references.push({ ...reference, key });
  // Laporan utuh di draf kosong: bab bawaan yang tidak dipakai tidak perlu disisakan.
  if (incoming.length >= 3 && !hasWriting(draft)) {
    const used = new Set(incoming.map((chapter) => key(chapter.title)));
    draft.chapters = draft.chapters.filter((chapter) => used.has(key(chapter.title)));
  }
  let position = 0;
  for (const chapter of incoming) {
    const index = draft.chapters.findIndex((item) => key(item.title) === key(chapter.title));
    if (index === -1) {
      if (draft.chapters.length >= MAX_CHAPTERS) continue;
      const sections = mergeSections([], chapter.sections);
      draft.chapters.splice(position, 0, {
        ...chapter,
        sections: sections.length ? sections : [newSection("")],
      });
      position += 1;
      continue;
    }
    const target = draft.chapters[index];
    if (chapter.sections.length) target.sections = mergeSections(target.sections, chapter.sections);
    position = index + 1;
  }
}

export type Summary = { title: string; sections: string[]; details: string };

const BLOCK_NAMES = {
  paragraph: "paragraf",
  list: "daftar",
  table: "tabel",
  figure: "gambar",
  equation: "rumus",
};

/** Misalnya "2 paragraf, 1 tabel". Blok kosong tidak dihitung, kecuali gambar yang belum diunggah. */
export function summarizeBlocks(blocks: Block[]): string {
  const counted = blocks.filter(
    (block) => isFilled(block) || (block.type === "figure" && block.caption),
  );
  return (
    Object.entries(BLOCK_NAMES)
      .map(([type, name]) => [counted.filter((block) => block.type === type).length, name] as const)
      .filter(([count]) => count)
      .map(([count, name]) => `${count} ${name}`)
      .join(", ") || "belum ada isi"
  );
}

export function summarize(chapters: Chapter[]): Summary[] {
  return chapters.map((chapter) => ({
    title: chapter.title,
    sections: chapter.sections.map((section) => section.title).filter(Boolean),
    details: summarizeBlocks(chapter.sections.flatMap((section) => section.blocks)),
  }));
}

/** Perintah yang bisa ditempel ke AI mana pun. Jawabannya terbaca oleh parseDraft. */
export function promptFor(draft: Draft): string {
  const outline = draft.chapters
    .map((chapter) =>
      [
        `# ${chapter.title}`,
        ...chapter.sections
          .filter((s) => s.title)
          .map((s) => `${s.level === 3 ? "###" : "##"} ${s.title}`),
      ].join("\n"),
    )
    .join("\n\n");
  const about = [
    draft.identity.title && `Judul: ${draft.identity.title}`,
    draft.identity.course && `Mata kuliah atau tempat: ${draft.identity.course}`,
  ]
    .filter(Boolean)
    .join("\n");
  return `Bantu saya merapikan catatan menjadi laporan akademik berbahasa Indonesia baku.
${about ? `\n${about}\n` : ""}
Aturan:
- Pakai hanya informasi dari catatan saya. Jangan mengarang data, angka, hasil, atau sumber.
- Kalau ada bagian yang datanya belum ada, tulis [LENGKAPI: apa yang kurang].
- Pakai susunan dan judul di bawah ini persis, dengan tanda # untuk bab, ## untuk subbab, dan ### untuk sub-subbab.
- Tulis istilah asing di antara tanda bintang, misalnya *throughput*.
- Tulis tabel dalam format markdown dan beri keterangan di atasnya, misalnya "Tabel 4.1 Hasil pengukuran". Sumber datanya ditulis di bawah tabel, misalnya "Sumber: hasil pengukuran".
- Tulis rumus dalam satu baris dengan nomor di akhir, misalnya P_n = P_0 * (1 + r)^n (3.1). Pakai _ untuk indeks, ^ untuk pangkat, dan / untuk pecahan.

Susunan:
${outline}

Catatan saya:
[tempel catatan, data, atau hasil percobaanmu di sini]`;
}
