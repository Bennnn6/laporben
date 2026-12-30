import { canonical, parseRich, toMarked, type Unit } from "@/lib/rich";
import { KEEP_CASE, type Labels } from "@/lib/text";

/** Penyangga supaya kursor bisa berada sesudah rujukan di ujung baris. */
const PAD = "\u200b";

export function readUnits(root: Node, italic = false): Unit[] {
  const units: Unit[] = [];
  for (const node of root.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      for (const char of (node.textContent ?? "").split(""))
        if (char !== PAD) units.push({ text: /[\u00a0\n]/.test(char) ? " " : char, italic });
    } else if (node instanceof HTMLElement) {
      const marker = node.dataset.marker;
      if (marker)
        units.push({
          text: "",
          italic,
          marker: { kind: marker[1] as "@" | "#", id: marker.slice(2, -1) },
        });
      else units.push(...readUnits(node, italic || node.tagName === "EM" || node.tagName === "I"));
    }
  }
  return units;
}

export const readMarked = (root: Node) => toMarked(readUnits(root));

const labelOf = (marker: string, labels: Labels) =>
  (marker[1] === "@" ? labels.citations : labels.assets)[marker.slice(2, -1)] || "[?]";

/** Nomor rujukan bisa berubah tanpa teksnya berubah. */
export function relabel(root: HTMLElement, labels: Labels): void {
  for (const chip of root.querySelectorAll<HTMLElement>("[data-marker]")) {
    const label = labelOf(chip.dataset.marker!, labels);
    if (chip.textContent !== label) chip.textContent = label;
  }
}

export function writeDom(root: HTMLElement, value: string, labels: Labels, caps: boolean): void {
  const parts = document.createDocumentFragment();
  const units = parseRich(value);
  for (let index = 0; index < units.length; ) {
    const { italic, marker } = units[index];
    const parent = italic ? parts.appendChild(document.createElement("em")) : parts;
    if (marker) {
      const chip = document.createElement("span");
      chip.dataset.marker = `[${marker.kind}${marker.id}]`;
      chip.contentEditable = "false";
      chip.className = "chip";
      chip.textContent = labelOf(chip.dataset.marker, labels);
      parent.append(chip);
      index += 1;
      if (index === units.length) parts.append(PAD);
      continue;
    }
    let text = "";
    while (units[index] && !units[index].marker && units[index].italic === italic)
      text += units[index++].text;
    if (!caps) {
      parent.append(text);
      continue;
    }
    // Judul bab dikapitalkan lewat CSS, tetapi satuan seperti GHz tetap benar.
    let position = 0;
    for (const match of text.matchAll(KEEP_CASE)) {
      parent.append(text.slice(position, match.index));
      const unit = document.createElement("span");
      unit.className = "normal-case";
      unit.textContent = match[0];
      parent.append(unit);
      position = match.index + match[0].length;
    }
    parent.append(text.slice(position));
  }
  root.replaceChildren(parts);
}

export function selectionIn(root: HTMLElement): Range | null {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return null;
  const range = selection.getRangeAt(0);
  return root.contains(range.startContainer) && root.contains(range.endContainer) ? range : null;
}

function unitsBefore(root: HTMLElement, node: Node, offset: number): Unit[] {
  const range = document.createRange();
  range.selectNodeContents(root);
  range.setEnd(node, offset);
  return readUnits(range.cloneContents());
}

/** Posisi kursor atau pilihan, dihitung per huruf dan per rujukan. */
export function readCaret(root: HTMLElement): { start: number; end: number } | null {
  const range = selectionIn(root);
  if (!range) return null;
  return {
    start: unitsBefore(root, range.startContainer, range.startOffset).length,
    end: unitsBefore(root, range.endContainer, range.endOffset).length,
  };
}

function pointAt(root: HTMLElement, at: number): [Node, number] {
  let left = at;
  const visit = (parent: Node): [Node, number] | null => {
    for (const [index, node] of [...parent.childNodes].entries()) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent ?? "";
        for (let position = 0; position <= text.length; position += 1) {
          if (left === 0 && text[position] !== PAD) return [node, position];
          if (position < text.length && text[position] !== PAD) left -= 1;
        }
      } else if (node instanceof HTMLElement && node.dataset.marker) {
        if (left === 0) return [parent, index];
        left -= 1;
      } else {
        const found = visit(node);
        if (found) return found;
      }
    }
    return null;
  };
  return visit(root) ?? [root, root.childNodes.length];
}

/** Letakkan kursor. `at` -1 berarti di akhir teks. */
export function placeCaret(root: HTMLElement, at: number, end = at): void {
  const selection = window.getSelection();
  if (!selection) return;
  if (at < 0) {
    selection.selectAllChildren(root);
    selection.collapseToEnd();
    return;
  }
  const from = pointAt(root, at);
  const to = end === at ? from : pointAt(root, end);
  selection.setBaseAndExtent(from[0], from[1], to[0], to[1]);
}

/** Teks di kiri dan kanan pilihan, untuk membagi paragraf atau menempel. */
export function splitAtCaret(root: HTMLElement): [before: string, after: string] {
  const units = readUnits(root);
  const { start, end } = readCaret(root) ?? { start: units.length, end: units.length };
  return [toMarked(units.slice(0, start)), toMarked(units.slice(end))];
}

/** Balik huruf miring pada pilihan, atau pada kata di tempat kursor. */
export function italicized(root: HTMLElement): { value: string; start: number; end: number } | null {
  const units = readUnits(root);
  const caret = readCaret(root);
  if (!caret) return null;
  let { start, end } = caret;
  const collapsed = start === end;
  if (collapsed) {
    const isWord = (unit?: Unit) => Boolean(unit && !unit.marker && /[\p{L}\d]/u.test(unit.text));
    while (isWord(units[start - 1])) start -= 1;
    while (isWord(units[end])) end += 1;
    if (start === end) return null;
  }
  const chosen = units.slice(start, end).filter((unit) => unit.text.trim() || unit.marker);
  const italic = !chosen.every((unit) => unit.italic);
  const next = units.map((unit, index) =>
    index >= start && index < end ? { ...unit, italic } : unit,
  );
  // Kursor kembali ke tempatnya, supaya ketikan berikutnya tidak menimpa kata itu.
  return { value: toMarked(next), ...(collapsed ? caret : { start, end }) };
}

/** Kursor di baris paling atas atau paling bawah, supaya panah pindah ke teks sebelahnya. */
export function atEdge(root: HTMLElement, side: "top" | "bottom"): boolean {
  const range = selectionIn(root)?.cloneRange();
  if (!range?.collapsed) return false;
  const box = root.getBoundingClientRect();
  const caret = range.getClientRects()[0];
  if (!caret) return true;
  return side === "top"
    ? caret.top - box.top < caret.height * 0.9
    : box.bottom - caret.bottom < caret.height * 0.9;
}

export { canonical };
