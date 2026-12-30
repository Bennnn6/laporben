import { newBlock, newId, newSection } from "./draft.ts";
import { richLength } from "./rich.ts";
import type { Block, BlockOf, BlockType, Chapter, Draft, Section } from "./types.ts";

/** Bagian kertas yang sedang diketik. `item` untuk butir daftar. */
export type Spot = { id: string; item?: number };
/** Kursor sesudah sebuah perubahan. `at` dihitung dalam posisi kursor, -1 berarti di akhir. */
export type Focus = { key: string; at: number } | null;
export type TextStyle = "paragraph" | "sub2" | "sub3" | "ordered" | "bullet";

export const MAX_BLOCKS = 300;

export const spotKey = ({ id, item }: Spot) => (item === undefined ? id : `${id}:${item}`);

type Place = {
  chapter: Chapter;
  section: Section;
  sectionIndex: number;
  index: number;
  block?: Block;
};

/** Cari blok atau subbab. `index` -1 berarti yang ditunjuk judul subbabnya. */
export function locate(draft: Draft, id: string): Place | undefined {
  for (const chapter of draft.chapters) {
    for (const [sectionIndex, section] of chapter.sections.entries()) {
      if (section.id === id) return { chapter, section, sectionIndex, index: -1 };
      const index = section.blocks.findIndex((block) => block.id === id);
      if (index >= 0) return { chapter, section, sectionIndex, index, block: section.blocks[index] };
    }
  }
}

const paragraph = (text = ""): BlockOf<"paragraph"> => ({
  type: "paragraph",
  id: newId("teks"),
  text,
});

function endOf(block: Block): Focus {
  if (block.type === "list")
    return { key: spotKey({ id: block.id, item: block.items.length - 1 }), at: -1 };
  return { key: block.id, at: -1 };
}

/** Enter: paragraf atau butir dibagi di posisi kursor. */
export function splitText(draft: Draft, spot: Spot, before: string, after: string): Focus {
  const place = locate(draft, spot.id);
  const block = place?.block;
  if (!place || !block) return null;
  const { blocks } = place.section;
  if (block.type === "paragraph") {
    if (blocks.length >= MAX_BLOCKS) return null;
    const next = paragraph(after);
    block.text = before;
    blocks.splice(place.index + 1, 0, next);
    return { key: next.id, at: 0 };
  }
  if (block.type !== "list" || spot.item === undefined) return null;
  const isLast = spot.item === block.items.length - 1;
  if (!before.trim() && !after.trim() && isLast) {
    // Enter di butir kosong terakhir berarti daftarnya selesai.
    const next = paragraph();
    block.items.pop();
    blocks.splice(place.index + (block.items.length ? 1 : 0), block.items.length ? 0 : 1, next);
    return { key: next.id, at: 0 };
  }
  if (block.items.length >= 50) return null;
  block.items.splice(spot.item, 1, before, after);
  return { key: spotKey({ id: block.id, item: spot.item + 1 }), at: 0 };
}

/** Backspace di awal teks: sambungkan ke teks sebelumnya. */
export function mergeBack(draft: Draft, spot: Spot): Focus {
  const place = locate(draft, spot.id);
  const block = place?.block;
  if (!place || !block) return null;
  const { blocks } = place.section;
  if (block.type === "list" && spot.item !== undefined) {
    if (spot.item > 0) {
      const previous = block.items[spot.item - 1];
      block.items.splice(spot.item - 1, 2, previous + block.items[spot.item]);
      return {
        key: spotKey({ id: block.id, item: spot.item - 1 }),
        at: richLength(previous),
      };
    }
    return restyle(draft, spot, "paragraph");
  }
  if (block.type !== "paragraph") return null;
  const previous = blocks[place.index - 1];
  if (!previous) {
    if (block.text.trim() || blocks.length === 1) return null;
    blocks.splice(0, 1);
    return blocks[0].type === "list"
      ? { key: spotKey({ id: blocks[0].id, item: 0 }), at: 0 }
      : { key: blocks[0].id, at: 0 };
  }
  if (previous.type === "paragraph") {
    const at = richLength(previous.text);
    previous.text += block.text;
    blocks.splice(place.index, 1);
    return { key: previous.id, at };
  }
  if (previous.type === "list") {
    const item = Math.max(0, previous.items.length - 1);
    const at = richLength(previous.items[item] ?? "");
    previous.items[item] = (previous.items[item] ?? "") + block.text;
    blocks.splice(place.index, 1);
    return { key: spotKey({ id: previous.id, item }), at };
  }
  if (block.text.trim()) return null;
  blocks.splice(place.index, 1);
  return endOf(previous);
}

const styleOfList = (block: BlockOf<"list">): TextStyle => (block.ordered ? "ordered" : "bullet");

/** Gaya teks di tempat kursor, seperti pilihan gaya di Word. */
export function styleAt(draft: Draft, id: string): TextStyle | null {
  const place = locate(draft, id);
  if (!place) return null;
  if (!place.block) return place.section.level === 3 ? "sub3" : "sub2";
  if (place.block.type === "paragraph") return "paragraph";
  return place.block.type === "list" ? styleOfList(place.block) : null;
}

const levelOf = (style: TextStyle) => (style === "sub3" ? 3 : 2);
const stripMarks = (text: string) =>
  text
    .replace(/\[[@#][\w-]+\]/g, "")
    .replaceAll("*", "")
    .trim()
    .slice(0, 300);

/** Ubah gaya teks: paragraf, daftar, atau judul subbab. */
export function restyle(draft: Draft, spot: Spot, style: TextStyle): Focus {
  const place = locate(draft, spot.id);
  if (!place) return null;
  const { chapter, section, sectionIndex, index, block } = place;

  if (!block) {
    if (style === "sub2" || style === "sub3") {
      section.level = levelOf(style);
      return { key: section.id, at: -1 };
    }
    // Judul menjadi teks biasa, dan isinya bergabung dengan subbab di atasnya.
    const heading = paragraph(section.title);
    const previous = chapter.sections[sectionIndex - 1];
    if (previous) {
      previous.blocks.push(heading, ...section.blocks);
      chapter.sections.splice(sectionIndex, 1);
    } else {
      section.title = "";
      section.blocks.unshift(heading);
    }
    return style === "paragraph"
      ? { key: heading.id, at: -1 }
      : restyle(draft, { id: heading.id }, style);
  }

  if (block.type !== "paragraph" && block.type !== "list") return null;
  const { blocks } = section;

  if (style === "sub2" || style === "sub3") {
    if (chapter.sections.length >= 60) return null;
    const item = spot.item ?? 0;
    const title = stripMarks(block.type === "list" ? (block.items[item] ?? "") : block.text);
    const added: Section = { ...newSection(title), level: levelOf(style) };
    const after: Block[] = blocks.splice(index + 1);
    blocks.splice(index, 1);
    if (block.type === "list") {
      if (item > 0) blocks.push({ ...block, items: block.items.slice(0, item) });
      if (item < block.items.length - 1)
        after.unshift({ ...block, id: newId("daftar"), items: block.items.slice(item + 1) });
    }
    added.blocks = after.length ? after : added.blocks;
    if (!blocks.length && !section.title.trim() && sectionIndex === 0 && !section.slide_points) {
      // Bab yang baru dimulai tidak menyisakan bagian kosong di atas judulnya.
      chapter.sections.splice(0, 1, added);
    } else {
      if (!blocks.length) blocks.push(paragraph());
      chapter.sections.splice(sectionIndex + 1, 0, added);
    }
    return { key: added.id, at: -1 };
  }

  if (style === "paragraph") {
    if (block.type === "paragraph") return { key: block.id, at: -1 };
    const item = spot.item ?? 0;
    const freed = paragraph(block.items[item] ?? "");
    const parts: Block[] = [];
    if (item > 0) parts.push({ ...block, items: block.items.slice(0, item) });
    parts.push(freed);
    if (item < block.items.length - 1)
      parts.push({
        ...block,
        id: item > 0 ? newId("daftar") : block.id,
        items: block.items.slice(item + 1),
      });
    blocks.splice(index, 1, ...parts);
    return { key: freed.id, at: 0 };
  }

  const ordered = style === "ordered";
  if (block.type === "list") {
    block.ordered = ordered;
    return { key: spotKey({ id: block.id, item: spot.item ?? 0 }), at: -1 };
  }
  const previous = blocks[index - 1];
  if (previous?.type === "list" && previous.ordered === ordered && previous.items.length < 50) {
    previous.items.push(block.text);
    blocks.splice(index, 1);
    return endOf(previous);
  }
  const list: BlockOf<"list"> = {
    type: "list",
    id: newId("daftar"),
    items: [block.text],
    ordered,
  };
  blocks.splice(index, 1, list);
  return endOf(list);
}

/** Sisipkan blok di dekat kursor. Paragraf kosong tetap ada di bawahnya untuk lanjut menulis. */
export function insertNear(draft: Draft, id: string, block: Block): Focus {
  const place = locate(draft, id);
  if (!place || place.section.blocks.length >= MAX_BLOCKS) return null;
  const { index, section } = place;
  const empty = place.block?.type === "paragraph" && !place.block.text.trim();
  section.blocks.splice(empty ? index : index + 1, 0, block);
  return { key: block.id, at: 0 };
}

export function insertNew(draft: Draft, id: string, type: BlockType): Focus {
  return insertNear(draft, id, newBlock(type));
}

/** Beberapa baris yang ditempel menjadi beberapa paragraf atau butir. */
export function pasteLines(
  draft: Draft,
  spot: Spot,
  before: string,
  lines: string[],
  after: string,
): Focus {
  const place = locate(draft, spot.id);
  const block = place?.block;
  if (!place || !block || !lines.length) return null;
  const texts = lines.length === 1 ? [before + lines[0] + after] : [...lines];
  if (lines.length > 1) {
    texts[0] = before + texts[0];
    texts[texts.length - 1] += after;
  }
  const at = richLength((lines.length === 1 ? before : "") + lines[lines.length - 1]);
  if (block.type === "list" && spot.item !== undefined) {
    block.items.splice(spot.item, 1, ...texts);
    block.items.splice(50);
    const item = Math.min(49, spot.item + texts.length - 1);
    return { key: spotKey({ id: block.id, item }), at };
  }
  if (block.type !== "paragraph") return null;
  const room = MAX_BLOCKS - place.section.blocks.length;
  const added = texts.slice(1, 1 + room).map((text) => paragraph(text));
  block.text = texts[0];
  place.section.blocks.splice(place.index + 1, 0, ...added);
  return { key: added.at(-1)?.id ?? block.id, at };
}

/** Hapus blok, atau subbab beserta isinya kalau yang ditunjuk judulnya. */
export function removeAt(draft: Draft, id: string): void {
  const place = locate(draft, id);
  if (!place) return;
  const { chapter, section, sectionIndex, index } = place;
  if (index >= 0) {
    section.blocks.splice(index, 1);
    if (!section.blocks.length) section.blocks.push(paragraph());
    return;
  }
  chapter.sections.splice(sectionIndex, 1);
  if (!chapter.sections.length) chapter.sections.push(newSection(""));
}

export function shift<Item>(items: Item[], index: number, offset: number): void {
  const target = index + offset;
  if (target < 0 || target >= items.length) return;
  const [item] = items.splice(index, 1);
  items.splice(target, 0, item);
}

/** Naik atau turun satu tempat. Blok di ujung subbab pindah ke subbab sebelahnya. */
export function moveAt(draft: Draft, id: string, offset: -1 | 1): void {
  const place = locate(draft, id);
  if (!place) return;
  const { chapter, section, sectionIndex, index, block } = place;
  if (!block) {
    shift(chapter.sections, sectionIndex, offset);
    return;
  }
  const target = index + offset;
  if (target >= 0 && target < section.blocks.length) {
    shift(section.blocks, index, offset);
    return;
  }
  const neighbour = chapter.sections[sectionIndex + offset];
  if (!neighbour || neighbour.blocks.length >= MAX_BLOCKS) return;
  section.blocks.splice(index, 1);
  if (!section.blocks.length) section.blocks.push(paragraph());
  if (offset < 0) neighbour.blocks.push(block);
  else neighbour.blocks.unshift(block);
}

/** Di kertas, satu blok adalah satu paragraf. Draf lama bisa menyimpan beberapa baris per blok. */
export function splitLines(draft: Draft): Draft {
  const divide = (block: Block): Block[] => {
    if (block.type !== "paragraph" || !block.text.includes("\n")) return [block];
    const lines = block.text.split("\n").filter((line) => line.trim());
    return (lines.length ? lines : [""]).map((text, index) =>
      index ? paragraph(text) : { ...block, text },
    );
  };
  return {
    ...draft,
    chapters: draft.chapters.map((chapter) => ({
      ...chapter,
      sections: chapter.sections.map((section) => {
        const blocks = section.blocks.flatMap(divide);
        return blocks.length > MAX_BLOCKS ? section : { ...section, blocks };
      }),
    })),
  };
}

/**
 * Setiap teks di kertas punya alamat, jadi satu fungsi cukup untuk membaca dan menulis semuanya:
 * `sampul:title`, `depan:abstract:0`, `bab:<bab>`, `<subbab>`, `<paragraf>`, `<daftar>:<butir>`,
 * `ket:<blok>`, `sumber:<blok>`, `sel:<tabel>:<baris>:<kolom>` (baris 0 adalah judul kolom).
 */
export type FrontText = "abstract" | "abstract_en" | "preface" | "thanks";

type TextField = {
  [Key in keyof Draft["identity"]]: Draft["identity"][Key] extends string ? Key : never;
}[keyof Draft["identity"]];

export function readText(draft: Draft, key: string): string {
  const [kind, id, row, column] = key.split(":");
  if (kind === "sampul") {
    const [field, index, part] = id.split(".");
    if (field === "members")
      return draft.identity.members[Number(index)]?.[part as "name" | "student_id"] ?? "";
    return String(draft.identity[field as TextField] ?? "");
  }
  if (kind === "depan") {
    const text = draft.front_matter[id as FrontText];
    return row === undefined ? text : (text.split("\n")[Number(row)] ?? "");
  }
  if (kind === "bab") return draft.chapters.find((chapter) => chapter.id === id)?.title ?? "";
  if (kind === "ket" || kind === "sumber" || kind === "sel") {
    const block = locate(draft, id)?.block;
    if (block?.type !== "figure" && block?.type !== "table") return "";
    if (kind === "ket") return block.caption;
    if (kind === "sumber") return block.source;
    if (block.type !== "table") return "";
    return [block.headers, ...block.rows][Number(row)]?.[Number(column)] ?? "";
  }
  const place = locate(draft, kind);
  if (!place) return "";
  const { block, section } = place;
  if (!block) return section.title;
  if (block.type === "list") return block.items[Number(id ?? 0)] ?? "";
  return block.type === "paragraph" || block.type === "equation" ? block.text : "";
}

export function writeText(draft: Draft, key: string, value: string): void {
  const [kind, id, row, column] = key.split(":");
  const line = value.slice(0, 300);
  if (kind === "sampul") {
    const [field, index, part] = id.split(".");
    if (field === "members") {
      const member = draft.identity.members[Number(index)];
      if (member) member[part as "name" | "student_id"] = line;
    } else if (field === "year") {
      const year = Number(value);
      draft.identity.year = year >= 1990 && year <= 2100 ? year : null;
    } else {
      draft.identity[field as TextField] = line as never;
    }
    return;
  }
  if (kind === "depan") {
    const front = draft.front_matter;
    if (row === undefined) {
      front[id as "keywords" | "keywords_en"] = line;
      return;
    }
    const lines = front[id as FrontText].split("\n");
    lines[Number(row)] = value;
    // Teks kosong berarti halamannya tidak dibuat. Spasi menjaganya tetap terbuka saat diedit.
    front[id as FrontText] = lines.join("\n") || " ";
    return;
  }
  if (kind === "bab") {
    const chapter = draft.chapters.find((item) => item.id === id);
    if (chapter) chapter.title = line;
    return;
  }
  if (kind === "ket" || kind === "sumber" || kind === "sel") {
    const block = locate(draft, id)?.block;
    if (block?.type !== "figure" && block?.type !== "table") return;
    if (kind === "ket") block.caption = line;
    else if (kind === "sumber") block.source = line;
    else if (block.type === "table") {
      const cells = [block.headers, ...block.rows][Number(row)];
      if (cells) cells[Number(column)] = value.slice(0, 2000);
    }
    return;
  }
  const place = locate(draft, kind);
  if (!place) return;
  const { block, section } = place;
  if (!block) section.title = line;
  else if (block.type === "list") block.items[Number(id ?? 0)] = value;
  else if (block.type === "paragraph") block.text = value;
  else if (block.type === "equation") block.text = value.slice(0, 2000);
}

/** Blok, subbab, atau bab pemilik sebuah teks. Sampul dan halaman awal tidak punya. */
export function ownerOf(key: string): { kind: "bab" | "isi"; id: string } | null {
  const [kind, id] = key.split(":");
  if (kind === "sampul" || kind === "depan") return null;
  if (kind === "bab") return { kind: "bab", id };
  if (kind === "ket" || kind === "sumber" || kind === "sel") return { kind: "isi", id };
  return { kind: "isi", id: kind };
}

/** Paragraf atau butir yang bisa dibagi dan disambung. */
export function spotOf(key: string): Spot {
  const [id, item] = key.split(":");
  return item === undefined ? { id } : { id, item: Number(item) };
}

/** Halaman awal menyimpan paragrafnya sebagai baris. */
export function splitFront(draft: Draft, key: string, before: string, after: string): Focus {
  const [, field, row] = key.split(":");
  const front = draft.front_matter;
  const lines = front[field as FrontText].split("\n");
  lines.splice(Number(row), 1, before, after);
  front[field as FrontText] = lines.join("\n");
  return { key: `depan:${field}:${Number(row) + 1}`, at: 0 };
}

export function mergeFront(draft: Draft, key: string): Focus {
  const [, field, row] = key.split(":");
  const index = Number(row);
  if (index === 0) return null;
  const front = draft.front_matter;
  const lines = front[field as FrontText].split("\n");
  const at = richLength(lines[index - 1]);
  lines.splice(index - 1, 2, lines[index - 1] + lines[index]);
  front[field as FrontText] = lines.join("\n") || " ";
  return { key: `depan:${field}:${index - 1}`, at };
}

/** Subbab baru di bawah tempat kursor. */
export function addSection(draft: Draft, id: string, title = ""): Focus {
  const chapter =
    draft.chapters.find((item) => item.id === id) ?? locate(draft, id)?.chapter;
  if (!chapter || chapter.sections.length >= 60) return null;
  const index = locate(draft, id)?.sectionIndex ?? chapter.sections.length - 1;
  const added = newSection(title);
  chapter.sections.splice(index + 1, 0, added);
  return { key: added.id, at: 0 };
}
