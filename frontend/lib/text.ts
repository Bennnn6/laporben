export type Run = { text: string; italic: boolean };
export type Labels = { citations: Record<string, string>; assets: Record<string, string> };
export type Span = { start: number; end: number; line: number };

// Aturan yang sama ada di backend/app/core/points.py. Kasus ujinya di sentences.cases.json.
const NEVER_ENDS =
  /(?:(?<!\w)(?:dkk|dr|drs|dra|prof|ir|no|hlm|gbr|tab|vs|yth|st|jl|al)|(?<!\w)[a-z])\.$/i;
const BOUNDARY = /(?<=[.!?])\s+(?=[A-Z0-9“"'([*])/g;

/** Karakter tak terlihat yang terbawa dari PDF dan ditolak Word. Sama dengan printable di schema.py. */
export const printable = (text: string) =>
  text
    .replace(/[\u000b\u000c]/g, " ")
    .replace(/[\u0000-\u0008\u000e-\u001f\ufffe\uffff]/g, "");

const CITATION = /\[@([\w-]+)\]/g;
const ASSET = /\[#([\w-]+)\]/g;
const ITALIC = /(?<![\w*])\*(\S(?:[^*\n]*\S)?)\*(?![\w*])/g;
const MISSING = "\u0000";

export function sentenceSpans(text: string): Span[] {
  const spans: Span[] = [];
  let lineStart = 0;
  for (const [index, line] of text.split("\n").entries()) {
    const trimmed = line.trim();
    if (trimmed) {
      const offset = lineStart + line.indexOf(trimmed);
      let start = 0;
      for (const match of trimmed.matchAll(BOUNDARY)) {
        if (!NEVER_ENDS.test(trimmed.slice(start, match.index))) {
          spans.push({ start: offset + start, end: offset + match.index, line: index });
          start = match.index + match[0].length;
        }
      }
      spans.push({ start: offset + start, end: offset + trimmed.length, line: index });
    }
    lineStart += line.length + 1;
  }
  return spans;
}

export function sentenceAt(text: string, caret: number): number {
  const spans = sentenceSpans(text);
  const index = spans.findIndex((span) => caret <= span.end);
  return index === -1 ? Math.max(0, spans.length - 1) : index;
}

export function parseInline(text: string, labels: Labels): Run[] {
  const resolved = text
    .replace(CITATION, (_, key: string) => labels.citations[key] || MISSING)
    .replace(ASSET, (_, id: string) => labels.assets[id] || MISSING)
    .replace(new RegExp(`\\s*${MISSING}`, "g"), "");
  const runs: Run[] = [];
  let position = 0;
  for (const match of resolved.matchAll(ITALIC)) {
    runs.push({ text: resolved.slice(position, match.index), italic: false });
    runs.push({ text: match[1], italic: true });
    position = match.index + match[0].length;
  }
  runs.push({ text: resolved.slice(position), italic: false });
  return runs.filter((run) => run.text);
}

export function plain(text: string, labels: Labels): string {
  return parseInline(text, labels)
    .map((run) => run.text)
    .join("");
}

export function markers(text: string) {
  return {
    citations: [...text.matchAll(CITATION)].map((match) => match[1]),
    assets: [...text.matchAll(ASSET)].map((match) => match[1]),
  };
}

export function roman(number: number): string {
  const symbols: [number, string][] = [
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let rest = number;
  let result = "";
  for (const [value, symbol] of symbols) {
    while (rest >= value) {
      result += symbol;
      rest -= value;
    }
  }
  return result;
}

export const KEEP_CASE = /\b(?:[kMGT]?Hz|dB[a-z]*|[kMGT]?bps|[kMG]?W|IoT|pH|mAh?|[km]m)\b/g;

/** Huruf besar untuk judul, tetapi satuan seperti GHz tetap benar. */
export function upper(text: string): string {
  const kept = text.match(KEEP_CASE) ?? [];
  return text
    .split(KEEP_CASE)
    .map((part, index) => part.toUpperCase() + (kept[index] ?? ""))
    .join("");
}
