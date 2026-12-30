import { strFromU8, unzipSync } from "fflate";

/** Bagian DOM yang dipakai, supaya bisa diuji tanpa browser. */
type Xml = {
  nodeName: string;
  childNodes: ArrayLike<Xml>;
  textContent: string | null;
  getAttribute?: (name: string) => string | null;
};
export type ParseXml = (xml: string) => { documentElement: Xml };

export type WordImage = { name: string; bytes: Uint8Array };
export type WordFile = {
  /** Isi dokumen dalam penulisan yang dipahami parseDraft. */
  lines: string[];
  /** Gambar yang disebut di `lines` sebagai [[gambar:N]]. */
  images: WordImage[];
  page: { margins: number[]; font: string; line: number };
};

/** Pengganti garis tegak di dalam sel, karena garis tegak memisahkan kolom. */
export const PIPE = "\ue000";
const MAX_UNPACKED = 300_000_000;
const NOT_WORD = "Ini bukan file Word (.docx) yang bisa dibaca.";

const kids = (node?: Xml | null): Xml[] => (node ? Array.from(node.childNodes) : []);
const child = (node: Xml | undefined, name: string) =>
  kids(node).find((item) => item.nodeName === name);
const attr = (node: Xml | undefined, name: string) => node?.getAttribute?.(name) ?? "";
const value = (node: Xml | undefined, name: string) => attr(child(node, name), "w:val");
/** Sakelar seperti <w:i/> aktif kecuali ditulis mati. */
const isOn = (node: Xml | undefined, name: string) => {
  const found = child(node, name);
  return Boolean(found) && !["0", "false", "off", "none"].includes(attr(found, "w:val"));
};

function descend(node: Xml, name: string, found: Xml[] = []): Xml[] {
  for (const item of kids(node)) {
    if (item.nodeName === "mc:Fallback") continue;
    if (item.nodeName === name) found.push(item);
    else descend(item, name, found);
  }
  return found;
}

// Rumus Word (OMML) ke penulisan rumus LaporBen.

const plainMath = (text: string) => /^(?:[\p{L}\p{N}.,]+|\(.*\))$/u.test(text);
const grouped = (text: string) => (plainMath(text) ? text : `{${text}}`);

function formula(node: Xml): string {
  const all = (parent?: Xml) => kids(parent).map(formula).join("");
  const part = (name: string) => all(child(node, name));
  switch (node.nodeName) {
    case "m:t":
      return node.textContent ?? "";
    case "m:f":
      return `(${part("m:num")})/(${part("m:den")})`;
    case "m:sSub":
      return `${grouped(part("m:e"))}_{${part("m:sub")}}`;
    case "m:sSup":
      return `${grouped(part("m:e"))}^{${part("m:sup")}}`;
    case "m:sSubSup":
      return `${grouped(part("m:e"))}_{${part("m:sub")}}^{${part("m:sup")}}`;
    case "m:rad":
      return `sqrt(${part("m:e")})`;
    case "m:d": {
      const properties = child(node, "m:dPr");
      const edge = (name: string, fallback: string) => {
        const found = child(properties, name);
        return found ? attr(found, "m:val") : fallback;
      };
      const inside = kids(node).filter((item) => item.nodeName === "m:e");
      return edge("m:begChr", "(") + inside.map(all).join(", ") + edge("m:endChr", ")");
    }
    case "m:nary": {
      const sign = attr(child(child(node, "m:naryPr"), "m:chr"), "m:val") || "∫";
      const low = part("m:sub");
      const high = part("m:sup");
      return `${sign}${low && `_{${low}}`}${high && `^{${high}}`} ${part("m:e")}`;
    }
    case "m:func":
      return `${part("m:fName")} ${part("m:e")}`;
    case "m:limLow":
      return `${grouped(part("m:e"))}_{${part("m:lim")}}`;
    case "m:limUpp":
      return `${grouped(part("m:e"))}^{${part("m:lim")}}`;
    case "m:mr":
      return `${kids(node).map(formula).filter(Boolean).join(", ")}; `;
    default:
      return /Pr$/.test(node.nodeName) ? "" : all(node);
  }
}

const SMALL: Record<string, string> = {
  subscript: "₀₁₂₃₄₅₆₇₈₉",
  superscript: "⁰¹²³⁴⁵⁶⁷⁸⁹",
};
/** Angka kecil punya huruf Unicode sendiri. Huruf dibiarkan biasa. */
const small = (text: string, kind: string) =>
  SMALL[kind] && /^\d+$/.test(text) ? [...text].map((digit) => SMALL[kind][+digit]).join("") : text;

/** Rumus pendek di tengah kalimat cukup ditulis sebagai teks. */
const inlineFormula = (text: string) =>
  text
    .replace(/_\{?(\d+)\}?/g, (_, digits) => small(digits, "subscript"))
    .replace(/\^\{?(\d+)\}?/g, (_, digits) => small(digits, "superscript"))
    .replace(/_\{([^{}]*)\}/g, "$1")
    .replace(/[{}]/g, "");

type Style = { name: string; outline: number | null; numId: string; line: string; font: string };
type Piece = { text: string; italic: boolean } | { math: string } | { image: number };

class Reader {
  lines: string[] = [];
  images: WordImage[] = [];
  private styles = new Map<string, Style>();
  private formats = new Map<string, string>();
  private targets = new Map<string, string>();

  private files: Record<string, Uint8Array>;
  private parseXml: ParseXml;

  constructor(files: Record<string, Uint8Array>, parseXml: ParseXml) {
    this.files = files;
    this.parseXml = parseXml;
    this.readStyles();
    this.readNumbering();
    for (const item of kids(this.open("word/_rels/document.xml.rels")))
      this.targets.set(attr(item, "Id"), attr(item, "Target"));
  }

  open(path: string): Xml | undefined {
    const file = this.files[path];
    return file && this.parseXml(strFromU8(file)).documentElement;
  }

  private readStyles() {
    const raw = new Map(
      kids(this.open("word/styles.xml"))
        .filter((item) => item.nodeName === "w:style")
        .map((item) => [attr(item, "w:styleId"), item]),
    );
    const resolve = (id: string, seen: string[] = []): Style | undefined => {
      const known = this.styles.get(id);
      const node = raw.get(id);
      if (known || !node || seen.includes(id)) return known;
      const base = resolve(value(node, "w:basedOn"), [...seen, id]);
      const layout = child(node, "w:pPr");
      const name = value(node, "w:name").toLowerCase();
      const outline = value(layout, "w:outlineLvl");
      const heading = /^(?:heading|judul) (\d)$/.exec(name);
      const fonts = child(child(node, "w:rPr"), "w:rFonts");
      const style = {
        name,
        outline: outline ? +outline : heading ? +heading[1] - 1 : (base?.outline ?? null),
        numId: value(child(layout, "w:numPr"), "w:numId") || base?.numId || "",
        line: attr(child(layout, "w:spacing"), "w:line") || base?.line || "",
        font: attr(fonts, "w:ascii") || base?.font || "",
      };
      this.styles.set(id, style);
      return style;
    };
    for (const id of raw.keys()) resolve(id);
  }

  private readNumbering() {
    const items = kids(this.open("word/numbering.xml"));
    const shapes = new Map(
      items
        .filter((item) => item.nodeName === "w:abstractNum")
        .map((item) => [attr(item, "w:abstractNumId"), value(child(item, "w:lvl"), "w:numFmt")]),
    );
    for (const item of items)
      if (item.nodeName === "w:num")
        this.formats.set(
          attr(item, "w:numId"),
          shapes.get(value(item, "w:abstractNumId")) ?? "decimal",
        );
  }

  private image(id: string): Piece[] {
    const target = this.targets.get(id);
    const bytes = target && this.files[target.startsWith("/") ? target.slice(1) : `word/${target}`];
    if (!bytes) return [];
    this.images.push({ name: target.split("/").at(-1)!, bytes });
    return [{ image: this.images.length }];
  }

  private pieces(node: Xml, italic = false): Piece[] {
    return kids(node).flatMap((item): Piece[] => {
      switch (item.nodeName) {
        case "w:r": {
          const properties = child(item, "w:rPr");
          const slanted = isOn(properties, "w:i");
          const kind = value(properties, "w:vertAlign");
          return this.pieces(item, slanted).map((piece) =>
            "text" in piece ? { ...piece, text: small(piece.text, kind) } : piece,
          );
        }
        case "w:t":
          return [{ text: item.textContent ?? "", italic }];
        case "w:tab":
          return [{ text: "\t", italic: false }];
        case "w:br":
        case "w:cr":
          return attr(item, "w:type") === "page" ? [] : [{ text: "\n", italic: false }];
        case "w:noBreakHyphen":
          return [{ text: "-", italic }];
        case "m:oMath":
          return [{ math: formula(item).trim() }];
        case "w:drawing":
        case "w:pict":
        case "w:object":
          return [
            ...descend(item, "a:blip").map((blip) => attr(blip, "r:embed")),
            ...descend(item, "v:imagedata").map((data) => attr(data, "r:id")),
          ].flatMap((id) => this.image(id));
        case "w:pPr":
        case "w:rPr":
        case "w:del":
        case "w:moveFrom":
        case "mc:Fallback":
          return [];
        default:
          return this.pieces(item, italic);
      }
    });
  }

  /** Beri tanda bintang pada potongan miring. Potongan yang bersebelahan digabung dulu. */
  private marked(pieces: Piece[], plain: boolean): string {
    const joined: { text: string; italic: boolean }[] = [];
    for (const piece of pieces) {
      if ("image" in piece) continue;
      const next =
        "math" in piece ? { text: inlineFormula(piece.math), italic: false } : { ...piece };
      const last = joined.at(-1);
      if (last && (last.italic === next.italic || !next.text.trim())) last.text += next.text;
      else joined.push(next);
    }
    return joined
      .map(({ text, italic }, index) => {
        const inside = text.trim();
        const splitsWord =
          /[\p{L}\p{N}]$/u.test(joined[index - 1]?.text ?? "") && /^[\p{L}\p{N}]/u.test(text);
        if (!italic || plain || !inside || /[*\n]/.test(inside) || splitsWord) return text;
        const [before, after] = text.split(inside);
        return `${before}*${inside}*${after}`;
      })
      .join("");
  }

  private paragraph(node: Xml) {
    const layout = child(node, "w:pPr");
    const style = this.styles.get(value(layout, "w:pStyle"));
    if (/^(?:toc |table of figures|toc heading)/.test(style?.name ?? "")) return;

    const pieces = this.pieces(node);
    const own = value(layout, "w:outlineLvl");
    const level = own ? +own : (style?.outline ?? 9);
    const math = pieces.flatMap((piece) => ("math" in piece && piece.math ? [piece.math] : []));
    const words = pieces.map((piece) => ("text" in piece ? piece.text : "")).join("");
    const number = /^\s*(?:\((\d+(?:\.\d+)*)\))?\s*$/.exec(words);
    if (math.length && number) {
      math.forEach((text, index) =>
        this.lines.push(
          `$$${text}$$${index === math.length - 1 && number[1] ? ` (${number[1]})` : ""}`,
        ),
      );
      return;
    }

    const caption = style?.name === "caption";
    const text = this.marked(pieces, level < 3)
      .replace(/\n\s*/g, level < 3 ? " " : "\n")
      .trim();
    const numbering = child(layout, "w:numPr");
    const numId = numbering ? value(numbering, "w:numId") : style?.numId;
    if (!text) this.lines.push("");
    else if (level < 3) {
      // "BAB I" dan judulnya bisa berada di dua paragraf terpisah.
      const lone = /^bab\s+(?:[ivxlc]+|\d+)$/i.test(text);
      this.lines.push(lone ? text : `${"#".repeat(level + 1)} ${text}`);
    } else if (numId && numId !== "0" && !caption) {
      const mark = this.formats.get(numId) === "bullet" ? "-" : "1.";
      this.lines.push(`${mark} ${text.replace(/\n/g, " ")}`);
    } else if (caption) this.lines.push(text.replace(/\n/g, " ").replace(/\.$/, ""));
    else this.lines.push(...text.split("\n"));
    for (const piece of pieces) if ("image" in piece) this.lines.push(`[[gambar:${piece.image}]]`);
  }

  private table(node: Xml) {
    const rows = descend(node, "w:tr").map((row) => descend(row, "w:tc"));
    const width = Math.max(0, ...rows.map((row) => row.length));
    // Kotak satu kolom dan tabel berisi gambar hanya dipakai untuk menata letak.
    if (width < 2 || descend(node, "a:blip").length || descend(node, "v:imagedata").length) {
      for (const cell of rows.flat()) this.blocks(cell);
      return;
    }
    this.lines.push("");
    for (const row of rows) {
      const cells = row.flatMap((cell) => {
        const properties = child(cell, "w:tcPr");
        const merge = child(properties, "w:vMerge");
        const continued = merge && attr(merge, "w:val") !== "restart";
        const text = continued
          ? ""
          : descend(cell, "w:p")
              .map((item) => this.marked(this.pieces(item), false).replace(/\s+/g, " ").trim())
              .filter(Boolean)
              .join(" ")
              .replace(/\|/g, PIPE);
        const span = Math.min(12, +value(properties, "w:gridSpan") || 1);
        return [text, ...Array<string>(span - 1).fill("")];
      });
      this.lines.push(`| ${cells.join(" | ")} |`);
    }
    this.lines.push("");
  }

  blocks(node: Xml) {
    for (const item of kids(node)) {
      if (item.nodeName === "w:p") this.paragraph(item);
      else if (item.nodeName === "w:tbl") this.table(item);
      else if (item.nodeName === "w:sdt") {
        const kind = descend(child(item, "w:sdtPr") ?? item, "w:docPartGallery")[0];
        if (attr(kind, "w:val") === "Table of Contents") this.lines.push("DAFTAR ISI");
        else this.blocks(child(item, "w:sdtContent") ?? item);
      } else if (!["w:tcPr", "w:sectPr", "w:del", "mc:Fallback"].includes(item.nodeName))
        this.blocks(item);
    }
  }

  page(body: Xml): WordFile["page"] {
    const sides = child(descend(body, "w:sectPr").at(-1), "w:pgMar");
    const base = [...this.styles.values()].find((style) => style.name === "normal");
    return {
      margins: ["top", "right", "bottom", "left"].map((side) => +attr(sides, `w:${side}`) / 567),
      font: base?.font ?? "",
      line: +(base?.line ?? 0) / 240,
    };
  }
}

/** Baca file Word di browser. Tidak ada yang dikirim ke server. */
export function readWord(bytes: Uint8Array, parseXml: ParseXml): WordFile {
  let files: Record<string, Uint8Array>;
  let size = 0;
  try {
    files = unzipSync(bytes, {
      filter: ({ name, originalSize }) => {
        if (!/^word\/(?:[a-z]+\.xml|_rels\/document\.xml\.rels|media\/.+)$/i.test(name))
          return false;
        size += originalSize;
        if (size > MAX_UNPACKED) throw new Error("terlalu besar");
        return true;
      },
    });
  } catch {
    throw new Error(size > MAX_UNPACKED ? "File ini terlalu besar untuk dibuka." : NOT_WORD);
  }
  if (!files["word/document.xml"]) throw new Error(NOT_WORD);
  const reader = new Reader(files, parseXml);
  const body = child(reader.open("word/document.xml"), "w:body");
  if (!body) throw new Error(NOT_WORD);
  reader.blocks(body);
  return { lines: reader.lines, images: reader.images, page: reader.page(body) };
}
