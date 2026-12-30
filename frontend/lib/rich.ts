/** Teks bertanda (`*miring*`, `[@pustaka]`, `[#gambar]`) dipecah per huruf untuk diedit di kertas. */
export type Unit = {
  /** Satu huruf. Kosong untuk rujukan. */
  text: string;
  italic: boolean;
  marker?: { kind: "@" | "#"; id: string };
};

const ITALIC = /(?<![\w*])\*(\S(?:[^*\n]*\S)?)\*(?![\w*])/g;
const MARKER = /\[([@#])([\w-]+)\]/g;

function segment(text: string, italic: boolean): Unit[] {
  const units: Unit[] = [];
  const letters = (part: string) => {
    for (const text of part.split("")) units.push({ text, italic });
  };
  let position = 0;
  for (const match of text.matchAll(MARKER)) {
    letters(text.slice(position, match.index));
    units.push({ text: "", italic, marker: { kind: match[1] as "@" | "#", id: match[2] } });
    position = match.index + match[0].length;
  }
  letters(text.slice(position));
  return units;
}

export function parseRich(text: string): Unit[] {
  const units: Unit[] = [];
  let position = 0;
  for (const match of text.matchAll(ITALIC)) {
    units.push(...segment(text.slice(position, match.index), false));
    units.push(...segment(match[1], true));
    position = match.index + match[0].length;
  }
  units.push(...segment(text.slice(position), false));
  return units;
}

const isWord = (unit?: Unit) => Boolean(unit && !unit.marker && /\w/.test(unit.text));
const isSpace = (unit?: Unit) => Boolean(unit && !unit.marker && /\s/.test(unit.text));
const write = (unit: Unit) => (unit.marker ? `[${unit.marker.kind}${unit.marker.id}]` : unit.text);

/** Kebalikan parseRich. Miring selalu mencakup kata utuh, karena tandanya tidak bisa di tengah kata. */
export function toMarked(source: Unit[]): string {
  const units = source.map((unit) => ({ ...unit, italic: unit.italic && !isSpace(unit) }));
  for (let start = 0; start < units.length; start += 1) {
    if (!isWord(units[start])) continue;
    let end = start;
    while (isWord(units[end])) end += 1;
    if (units.slice(start, end).some((unit) => unit.italic))
      for (let index = start; index < end; index += 1) units[index].italic = true;
    start = end;
  }
  let result = "";
  for (let index = 0; index < units.length; ) {
    if (!units[index].italic) {
      result += write(units[index]);
      index += 1;
      continue;
    }
    // Spasi di antara dua kata miring ikut di dalam tandanya.
    let end = index + 1;
    for (let next = end; next < units.length && units[next].text !== "\n"; next += 1) {
      if (units[next].italic) end = next + 1;
      else if (!isSpace(units[next])) break;
    }
    const inside = units.slice(index, end).map(write).join("").replaceAll("*", "");
    result += inside && !result.endsWith("*") ? `*${inside}*` : inside;
    index = end;
  }
  return result;
}

/** Bentuk baku, supaya dua teks yang tampil sama juga dianggap sama. */
export const canonical = (text: string) => toMarked(parseRich(text.replaceAll("\u00a0", " ")));

/** Jumlah posisi kursor dalam teks. Satu rujukan dihitung satu. */
export const richLength = (text: string) => parseRich(text).length;
