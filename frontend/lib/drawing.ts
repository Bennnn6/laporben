import { formatNumber, parseNumber } from "./table.ts";

export type DrawingKind = "grafik" | "alir" | "blok" | "pohon" | "jadwal" | "sebab" | "usecase";
export type ChartShape = "batang" | "garis" | "lingkaran";

/** Isian sebuah grafik atau diagram. Disimpan bersama gambarnya supaya bisa diubah lagi. */
export type Drawing = {
  kind: DrawingKind;
  /** Satu baris untuk satu langkah, kotak, atau data. */
  text: string;
  shape: ChartShape;
  /** Judul sumbu tegak grafik, atau satuan waktu di jadwal. */
  axis: string;
};

export type Picture = { svg: string; width: number; height: number };

export const DRAWINGS: {
  kind: DrawingKind;
  name: string;
  detail: string;
  caption: string;
  help: string;
  example: string;
}[] = [
  {
    kind: "grafik",
    name: "Grafik",
    detail: "Batang, garis, atau lingkaran dari angka",
    caption: "Grafik ",
    help: "Baris pertama judul kolom, baris berikutnya data. Pisahkan dengan titik koma, atau tempel langsung dari Excel.",
    example: "Jarak (m); Lantai 1; Lantai 2\n1; -40; -52\n3; -51; -60\n5; -58; -67\n7; -66; -74",
  },
  {
    kind: "alir",
    name: "Diagram alir",
    detail: "Urutan langkah dan keputusan",
    caption: "Diagram alir ",
    help: "Satu langkah per baris. Akhiri dengan tanda tanya untuk keputusan. Tambahkan “tidak ke 2” kalau jawaban tidak harus kembali ke baris kedua.",
    example: "Mulai\nBaca data sensor\nHitung nilai rata-rata\nData lengkap? tidak ke 2\nTampilkan hasil\nSelesai",
  },
  {
    kind: "blok",
    name: "Diagram blok",
    detail: "Bagian alat atau sistem dan aliran datanya",
    caption: "Diagram blok ",
    help: "Satu tahap per baris, dari kiri ke kanan. Pisahkan dengan titik koma kalau satu tahap punya beberapa kotak.",
    example: "Sensor suhu; Sensor gerak\nESP32\nServer\nAplikasi; Notifikasi",
  },
  {
    kind: "pohon",
    name: "Struktur organisasi",
    detail: "Bagan bertingkat, misalnya jabatan atau topik",
    caption: "Struktur organisasi ",
    help: "Satu kotak per baris. Awali dengan tanda minus untuk bawahannya, dua minus untuk tingkat di bawahnya lagi.",
    example: "Direktur\n- Manajer Teknik\n-- Tim Jaringan\n-- Tim Perangkat\n- Manajer Layanan\n-- Tim Pelanggan\n- Manajer Keuangan",
  },
  {
    kind: "jadwal",
    name: "Jadwal (Gantt)",
    detail: "Kegiatan dan lama pengerjaannya",
    caption: "Jadwal pengerjaan ",
    help: "Tulis kegiatan, titik dua, lalu waktunya. Misalnya “Survei: 1-2” atau “Bimbingan: 2, 4, 6”.",
    example: "Studi literatur: 1-3\nPerancangan: 3-5\nPembuatan alat: 5-8\nPengujian: 8-10\nPenyusunan laporan: 2-4, 9-12",
  },
  {
    kind: "sebab",
    name: "Diagram sebab akibat",
    detail: "Tulang ikan (fishbone) untuk mencari penyebab",
    caption: "Diagram sebab akibat ",
    help: "Baris pertama masalahnya. Baris berikutnya kategori, titik dua, lalu penyebabnya dipisah titik koma.",
    example: "Sinyal WiFi lemah\nPerangkat: antena rusak; perangkat lama\nLokasi: tembok tebal; jarak jauh\nMetode: kanal bertabrakan\nPengguna: terlalu banyak perangkat",
  },
  {
    kind: "usecase",
    name: "Use case",
    detail: "Pengguna dan yang bisa mereka lakukan",
    caption: "Diagram use case ",
    help: "Baris pertama nama sistem. Baris berikutnya pengguna, titik dua, lalu kegiatannya dipisah titik koma.",
    example: "Aplikasi Peminjaman Ruang\nMahasiswa: Masuk akun; Cari ruang; Pesan ruang\nAdmin: Masuk akun; Setujui pesanan; Kelola ruang",
  },
];

export function readDrawing(text: string | null | undefined): Drawing | null {
  if (!text) return null;
  try {
    const found = JSON.parse(text) as Partial<Drawing>;
    if (typeof found.text !== "string" || !DRAWINGS.some((item) => item.kind === found.kind))
      return null;
    return { shape: "batang", axis: "", ...found } as Drawing;
  } catch {
    return null;
  }
}

const INK = "#1a1a1a";
const SOFT = "#5c5c5c";
const LINE = "#3d3d3d";
const GRID = "#d9d9d9";
const FILL = "#e8f0f9";
const DECISION = "#fdf0dc";
/** Lolos pemeriksaan buta warna untuk pasangan yang bersebelahan. */
export const SERIES = ["#1f5fa8", "#e08a1e", "#1b8a6b", "#8a4fb0", "#7f9a1f", "#c2417a"];
/** Lebar terkecil. Di kertas 15 cm, huruf 15 di sini tercetak kira-kira 9 pt. */
const WIDTH = 720;
const SIZE = 15;

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Perkiraan lebar huruf Arial, cukup untuk memutus baris tanpa browser. */
function widthOf(text: string, size = SIZE): number {
  let total = 0;
  for (const letter of text) {
    if (/[iljI.,;:'|!() ]/.test(letter)) total += 0.3;
    else if (/[mwMW@%]/.test(letter)) total += 0.88;
    else if (/[A-Z]/.test(letter)) total += 0.7;
    else total += 0.56;
  }
  return total * size;
}

function wrap(text: string, max: number, size = SIZE): string[] {
  const lines: string[] = [];
  let line = "";
  for (let word of text.trim().split(/\s+/)) {
    // Satu kata yang lebih lebar dari kotaknya dipotong.
    while (widthOf(word, size) > max && word.length > 4) {
      let cut = word.length - 1;
      while (cut > 3 && widthOf(`${word.slice(0, cut)}-`, size) > max) cut -= 1;
      if (line) lines.push(line);
      lines.push(`${word.slice(0, cut)}-`);
      line = "";
      word = word.slice(cut);
    }
    const next = line ? `${line} ${word}` : word;
    if (line && widthOf(next, size) > max) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

type Point = [x: number, y: number];
type Anchor = "start" | "middle" | "end";

class Sketch {
  private parts: string[] = [];

  add(part: string) {
    this.parts.push(part);
  }

  /** Beberapa baris teks, berpusat di `y`. */
  text(
    lines: string | string[],
    x: number,
    y: number,
    { size = SIZE, anchor = "middle" as Anchor, bold = false, color = INK, halo = false } = {},
  ) {
    const all = [lines].flat();
    const step = size * 1.22;
    all.forEach((line, index) => {
      const top = y + (index - (all.length - 1) / 2) * step + size * 0.35;
      this.add(
        `<text x="${round(x)}" y="${round(top)}" font-size="${size}" text-anchor="${anchor}" fill="${color}"${bold ? ' font-weight="bold"' : ""}${halo ? ' stroke="#fff" stroke-width="5" paint-order="stroke"' : ""}>${escape(line)}</text>`,
      );
    });
  }

  box(x: number, y: number, w: number, h: number, { radius = 4, fill = FILL } = {}) {
    this.add(
      `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" rx="${radius}" fill="${fill}" stroke="${LINE}" stroke-width="1.5"/>`,
    );
  }

  polygon(points: Point[], fill: string, stroke = LINE) {
    this.add(
      `<polygon points="${points.map((point) => point.map(round).join(",")).join(" ")}" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>`,
    );
  }

  line(points: Point[], { color = LINE, width = 1.5, dash = "" } = {}) {
    this.add(
      `<polyline points="${points.map((point) => point.map(round).join(",")).join(" ")}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`,
    );
  }

  arrow(points: Point[]) {
    const [end, before] = [points.at(-1)!, points.at(-2)!];
    const angle = Math.atan2(end[1] - before[1], end[0] - before[0]);
    const at = (back: number, side: number): Point => [
      end[0] - back * Math.cos(angle) - side * Math.sin(angle),
      end[1] - back * Math.sin(angle) + side * Math.cos(angle),
    ];
    this.line([...points.slice(0, -1), at(8, 0)]);
    this.polygon([end, at(10, 5), at(10, -5)], LINE);
  }

  finish(width: number, height: number): Picture {
    const [w, h] = [Math.ceil(width), Math.ceil(height)];
    return {
      width: w,
      height: h,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Arial, Liberation Sans, Helvetica, sans-serif"><rect width="100%" height="100%" fill="#fff"/>${this.parts.join("")}</svg>`,
    };
  }
}

const round = (value: number) => Math.round(value * 10) / 10;
const linesOf = (text: string) =>
  text
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .filter((line) => line.trim());
const itemsOf = (text: string) =>
  text
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean);

function demand(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}

const heightOf = (lines: string[], size = SIZE) => lines.length * size * 1.22 + 20;

// ---------------------------------------------------------------- diagram alir

type Step = { lines: string[]; shape: "ujung" | "data" | "proses" | "keputusan"; no: number; h: number };

const BOX = 210;
const LINK = 26;

function readSteps(text: string): Step[] {
  const rows = linesOf(text);
  demand(rows.length, "Tulis langkahnya dulu, satu langkah per baris.");
  demand(rows.length <= 30, "Diagram alir paling banyak 30 langkah. Bagi menjadi dua diagram.");
  return rows.map((row, index) => {
    const [, question, target] =
      /^(.*\?)\s*(?:(?:jika |kalau |bila )?tidak\b[,:]?\s*(?:kembali\s+)?(?:ke\s+)?(?:langkah\s+|baris\s+)?(\d+)?.*)?$/i.exec(
        row.trim(),
      ) ?? [];
    const no = Number(target ?? 0);
    if (no > rows.length || (target && no < 1))
      throw new Error(`Baris ${index + 1} menuju langkah ${no}, padahal hanya ada ${rows.length} langkah.`);
    const words = question ?? row.trim();
    const shape = question
      ? "keputusan"
      : /^(mulai|selesai|start|end|akhir)$/i.test(words)
        ? "ujung"
        : /^(baca|masukkan|masukan|input|output|tampilkan|cetak|simpan data|data)\b/i.test(words)
          ? "data"
          : "proses";
    const lines = wrap(words, shape === "keputusan" ? 130 : shape === "data" ? 165 : 185);
    const h = shape === "keputusan" ? Math.max(74, lines.length * 19 + 48) : Math.max(40, heightOf(lines));
    return { lines, shape, no, h };
  });
}

function flow(text: string): Picture {
  const steps = readSteps(text);
  const total = steps.reduce((sum, step) => sum + step.h + LINK, 0);
  const columns: number[][] = [];
  // Tinggi kolom dijaga supaya hurufnya tetap terbaca setelah dikecilkan di kertas.
  const count = Math.min(3, Math.max(1, Math.ceil(total / 640)));
  let filled = Infinity;
  steps.forEach((step, index) => {
    if (filled > (total / count) * 0.98 && columns.length < count) {
      columns.push([]);
      filled = 0;
    }
    columns.at(-1)!.push(index);
    filled += step.h + LINK;
  });

  const sketch = new Sketch();
  const pitch = BOX + 110;
  const width = Math.max(WIDTH, columns.length * pitch + 40);
  const start = (width - (columns.length - 1) * pitch) / 2;
  const place: { x: number; y: number; column: number }[] = [];
  let height = 0;
  columns.forEach((column, c) => {
    let y = 16;
    for (const index of column) {
      place[index] = { x: start + c * pitch, y, column: c };
      y += steps[index].h + LINK;
    }
    height = Math.max(height, y - LINK + 16);
  });

  const jumps = steps.flatMap((step, index) => (step.no ? [{ from: index, to: step.no - 1 }] : []));
  // Panah penghubung digambar dulu, supaya kotak menutupi ujungnya.
  steps.forEach((step, index) => {
    const next = place[index + 1];
    if (!next || step.shape === "ujung" && /^(selesai|end|akhir)$/i.test(step.lines.join(" "))) return;
    const { x, y, column } = place[index];
    const bottom = y + step.h;
    if (next.column === column) sketch.arrow([[x, bottom], [x, next.y]]);
    else {
      const gutter = x + pitch / 2;
      sketch.arrow([[x, bottom], [x, bottom + 12], [gutter, bottom + 12], [gutter, 6], [next.x, 6], [next.x, next.y]]);
      height = Math.max(height, bottom + 24);
    }
    if (step.shape === "keputusan")
      sketch.text("Ya", x + 8, bottom + 11, { size: 13, anchor: "start", halo: true });
  });
  const lanes = [0, 0, 0];
  let letter = 0;
  for (const { from, to } of jumps) {
    const [a, b] = [place[from], place[to]];
    const [ay, by] = [a.y + steps[from].h / 2, b.y + steps[to].h / 2];
    const left = a.x - BOX / 2;
    if (a.column === b.column) {
      const lane = left - 16 - 9 * (lanes[a.column]++ % 3);
      const edge = b.x - BOX / 2 + (steps[to].shape === "data" ? 8 : 0);
      sketch.arrow([[left, ay], [lane, ay], [lane, by - 5], [edge, by - 5]]);
    } else {
      // Beda kolom: dihubungkan dengan lingkaran berhuruf, seperti lambang penghubung baku.
      const name = String.fromCharCode(65 + letter++);
      for (const [cx, cy, out] of [[left - 44, ay, true], [b.x - BOX / 2 - 34, by, false]] as const) {
        sketch.arrow(out ? [[left, cy], [cx + 11, cy]] : [[cx + 11, cy], [b.x - BOX / 2, cy]]);
        sketch.add(`<circle cx="${round(cx)}" cy="${round(cy)}" r="11" fill="#fff" stroke="${LINE}" stroke-width="1.5"/>`);
        sketch.text(name, cx, cy, { size: 13 });
      }
    }
    sketch.text("Tidak", left - 2, ay - (a.column === b.column ? 12 : 20), { size: 13, anchor: "end", halo: true });
  }
  steps.forEach((step, index) => {
    const { x, y } = place[index];
    const [l, r, mid, bottom] = [x - BOX / 2, x + BOX / 2, y + step.h / 2, y + step.h];
    if (step.shape === "keputusan") sketch.polygon([[x, y], [r, mid], [x, bottom], [l, mid]], DECISION);
    else if (step.shape === "data") sketch.polygon([[l + 16, y], [r, y], [r - 16, bottom], [l, bottom]], "#fff");
    else sketch.box(l, y, BOX, step.h, { radius: step.shape === "ujung" ? step.h / 2 : 4 });
    sketch.text(step.lines, x, mid);
  });
  return sketch.finish(width, height);
}

// ---------------------------------------------------------------- diagram blok

function blocks(text: string): Picture {
  const stages = linesOf(text).map(itemsOf).filter((stage) => stage.length);
  demand(stages.length, "Tulis tahapnya dulu, satu tahap per baris.");
  demand(stages.length <= 7, "Diagram blok paling banyak 7 tahap ke samping.");
  demand(stages.every((stage) => stage.length <= 6), "Satu tahap paling banyak berisi 6 kotak.");
  const width = stages.length > 5 ? 1000 : stages.length > 4 ? 860 : WIDTH;
  const gap = 44;
  const box = Math.min(190, (width - 24 - gap * (stages.length - 1)) / stages.length);
  const wrapped = stages.map((stage) => stage.map((item) => wrap(item, box - 18)));
  const h = Math.max(52, ...wrapped.flat().map((lines) => heightOf(lines)));
  const tallest = Math.max(...stages.map((stage) => stage.length));
  const height = tallest * h + (tallest - 1) * 22 + 40;
  const left = (width - box * stages.length - gap * (stages.length - 1)) / 2;
  const at = (c: number, r: number): Point => [
    left + c * (box + gap),
    height / 2 + (r - (stages[c].length - 1) / 2) * (h + 22),
  ];
  const sketch = new Sketch();
  stages.slice(1).forEach((stage, c) => {
    const before = stages[c];
    before.forEach((_, i) =>
      stage.forEach((_, j) => {
        if (before.length === stage.length && i !== j) return;
        const [x1, y1] = at(c, i);
        const [x2, y2] = at(c + 1, j);
        const middle = x1 + box + gap / 2;
        sketch.arrow(
          y1 === y2
            ? [[x1 + box, y1], [x2, y2]]
            : [[x1 + box, y1], [middle, y1], [middle, y2], [x2, y2]],
        );
      }),
    );
  });
  stages.forEach((stage, c) =>
    stage.forEach((_, r) => {
      const [x, y] = at(c, r);
      sketch.box(x, y - h / 2, box, h);
      sketch.text(wrapped[c][r], x + box / 2, y);
    }),
  );
  return sketch.finish(width, height);
}

// ------------------------------------------------------------ bagan bertingkat

type Branch = { lines: string[]; children: Branch[]; stacked: boolean; width: number };

const NODE = 144;

function tree(text: string): Picture {
  const rows = linesOf(text);
  demand(rows.length, "Tulis kotaknya dulu, satu kotak per baris.");
  demand(rows.length <= 40, "Bagan paling banyak 40 kotak.");
  const roots: Branch[] = [];
  const path: Branch[] = [];
  for (const row of rows) {
    const [, marks, name] = /^\s*([-–•\s]*)(.*)$/.exec(row)!;
    const level = Math.min(marks.replace(/\s/g, "").length, path.length);
    const branch: Branch = { lines: wrap(name || " ", NODE - 16), children: [], stacked: false, width: 0 };
    (level ? path[level - 1].children : roots).push(branch);
    path.splice(level, path.length, branch);
  }
  demand(roots.length === 1, "Bagan perlu satu kotak paling atas. Awali kotak lainnya dengan tanda minus.");

  const h = Math.max(44, ...collect(roots[0]).map((branch) => heightOf(branch.lines)));
  const [across, down] = [18, 34];
  const measure = (branch: Branch, depth: number): number => {
    const { children } = branch;
    // Bawahan terakhir disusun ke bawah, supaya bagannya tidak melebar.
    branch.stacked = depth > 0 && children.length > 1 && children.every((child) => !child.children.length);
    const inner = branch.stacked
      ? (children.forEach((child) => measure(child, depth + 1)), NODE + 24)
      : children.reduce((sum, child) => sum + measure(child, depth + 1), 0) +
        across * Math.max(0, children.length - 1);
    branch.width = Math.max(NODE, inner);
    return branch.width;
  };
  const wide = measure(roots[0], 0);
  demand(wide <= 1160, "Bagan ini terlalu lebar. Kurangi cabangnya, atau bagi menjadi dua bagan.");
  const width = Math.max(WIDTH, wide + 32);
  const sketch = new Sketch();
  let height = 0;
  const put = (branch: Branch, x: number, y: number) => {
    sketch.box(x - NODE / 2, y, NODE, h);
    sketch.text(branch.lines, x, y + h / 2);
    height = Math.max(height, y + h);
    const bottom = y + h;
    if (branch.stacked) {
      const rail = x - NODE / 2 + 10;
      branch.children.forEach((child, index) => {
        const top = bottom + 16 + index * (h + 14);
        sketch.line([[rail, bottom], [rail, top + h / 2], [rail + 14, top + h / 2]]);
        put(child, x + 24, top);
      });
      return;
    }
    const all = branch.children.reduce((sum, child) => sum + child.width, 0) + across * Math.max(0, branch.children.length - 1);
    let from = x - all / 2;
    for (const child of branch.children) {
      const cx = from + child.width / 2;
      sketch.line([[x, bottom], [x, bottom + down / 2], [cx, bottom + down / 2], [cx, bottom + down]]);
      put(child, cx, bottom + down);
      from += child.width + across;
    }
  };
  put(roots[0], width / 2, 16);
  return sketch.finish(width, height + 16);
}

function collect(branch: Branch): Branch[] {
  return [branch, ...branch.children.flatMap(collect)];
}

// --------------------------------------------------------------------- jadwal

function schedule(text: string, unit: string): Picture {
  const rows = linesOf(text).map((row) => {
    const [, name, times] = /^(.*?)\s*[:;]\s*([\d\s,–-]+)$/.exec(row) ?? [];
    if (!name) throw new Error(`“${row.trim()}” belum punya waktu. Tulis misalnya “${row.trim().replace(/[:;].*$/, "")}: 1-2”.`);
    const spans = times
      .split(",")
      .map((part) => part.split(/[-–]/).map((value) => Number(value.trim())))
      .filter(([from]) => from > 0)
      .map(([from, to = from]) => [Math.min(from, to || from), Math.max(from, to || from)]);
    return { lines: wrap(name, 210), spans };
  });
  demand(rows.length, "Tulis kegiatannya dulu, satu kegiatan per baris.");
  demand(rows.length <= 20, "Jadwal paling banyak 20 kegiatan.");
  const last = Math.max(...rows.flatMap((row) => row.spans.map(([, to]) => to)));
  demand(last <= 32, "Waktunya paling jauh 32. Pakai satuan bulan kalau lebih lama.");
  const width = last > 16 ? 860 : WIDTH;
  const label = 232;
  const cell = (width - label - 12) / last;
  const heights = rows.map((row) => Math.max(34, row.lines.length * 18 + 14));
  const top = 58;
  const height = top + heights.reduce((sum, h) => sum + h, 0);
  const sketch = new Sketch();
  sketch.text("Kegiatan", 10, 30, { anchor: "start", bold: true });
  sketch.text(`${unit || "Minggu"} ke-`, label + (width - label - 12) / 2, 16, { bold: true });
  for (let time = 1; time <= last; time += 1)
    sketch.text(String(time), label + (time - 0.5) * cell, 43, { size: last > 24 ? 12 : 14 });
  let y = top;
  rows.forEach((row, index) => {
    const h = heights[index];
    sketch.text(row.lines, 10, y + h / 2, { anchor: "start" });
    for (const [from, to] of row.spans)
      sketch.add(
        `<rect x="${round(label + (from - 1) * cell + 1.5)}" y="${round(y + 7)}" width="${round((to - from + 1) * cell - 3)}" height="${round(h - 14)}" rx="3" fill="${SERIES[0]}"/>`,
      );
    y += h;
  });
  y = top;
  for (const h of [0, ...heights]) {
    y += h;
    sketch.line([[4, y], [width - 12, y]], { color: "#b8b8b8", width: 1 });
  }
  for (let time = 0; time <= last; time += 1)
    sketch.line([[label + time * cell, 28], [label + time * cell, height]], { color: "#d0d0d0", width: 1 });
  return sketch.finish(width, height + 8);
}

// --------------------------------------------------------------- sebab akibat

const splitNamed = (row: string): [string, string[]] => {
  const at = row.indexOf(":");
  return at < 0 ? [row.trim(), []] : [row.slice(0, at).trim(), itemsOf(row.slice(at + 1))];
};

function fishbone(text: string): Picture {
  const [effect, ...rest] = linesOf(text);
  demand(effect && rest.length, "Tulis masalahnya di baris pertama, lalu minimal satu kategori penyebab.");
  demand(rest.length <= 8, "Paling banyak 8 kategori penyebab.");
  const bones = rest.map(splitNamed);
  demand(bones.every(([, causes]) => causes.length <= 5), "Satu kategori paling banyak berisi 5 penyebab.");
  const pairs = Math.ceil(bones.length / 2);
  const pitch = pairs > 3 ? 215 : pairs > 2 ? 235 : 270;
  const head = wrap(effect.replace(/^(?:akibat|masalah)\s*:\s*/i, ""), 128);
  const width = Math.max(WIDTH, pairs * pitch + 220);
  const reach = Math.max(120, Math.max(...bones.map(([, causes]) => causes.length)) * 36 + 34);
  const middle = reach + 52;
  const height = bones.length > 1 ? middle * 2 : middle + 50;
  const end = width - 164;
  const sketch = new Sketch();
  sketch.arrow([[14, middle], [end, middle]]);
  const h = Math.max(60, heightOf(head) + 8);
  sketch.box(end, middle - h / 2, 152, h, { fill: DECISION });
  sketch.text(head, end + 76, middle, { bold: true });
  const spread = (end - 40) / pairs;
  bones.forEach(([name, causes], index) => {
    const up = index % 2 === 0 ? -1 : 1;
    const foot = end - 24 - (pairs - 1 - Math.floor(index / 2)) * spread;
    const slope = 0.42;
    const top: Point = [foot - reach * slope, middle + up * reach];
    sketch.arrow([top, [foot, middle]]);
    const label = wrap(name, 150);
    const tall = label.length * 18 + 12;
    const wide = Math.max(...label.map((line) => widthOf(line))) + 26;
    sketch.box(top[0] - wide / 2, top[1] + (up < 0 ? -tall : 0), wide, tall);
    sketch.text(label, top[0], top[1] + (up * tall) / 2, { bold: true });
    causes.forEach((cause, order) => {
      const away = reach * (1 - (order + 0.75) / (causes.length + 0.5));
      const [x, y] = [foot - away * slope, middle + up * away];
      const lines = wrap(cause, spread - 48, 13.5);
      // Tulang bagian atas condong ke arah teksnya, jadi teksnya diberi jarak.
      const long = Math.max(...lines.map((line) => widthOf(line, 13.5))) + 8 + (up < 0 ? lines.length * 8 : 0);
      sketch.arrow([[x - long, y], [x, y]]);
      sketch.text(lines, x - long, y - 4 - lines.length * 8.2, { size: 13.5, anchor: "start" });
    });
  });
  return sketch.finish(width, height);
}

// ------------------------------------------------------------------- use case

function caseDiagram(text: string): Picture {
  const rows = linesOf(text);
  const system = rows[0]?.includes(":") ? "Sistem" : rows.shift();
  const actors = rows.map(splitNamed);
  demand(system && actors.length, "Tulis nama sistemnya, lalu pengguna dan kegiatannya di baris berikutnya.");
  demand(actors.length <= 6, "Paling banyak 6 pengguna dalam satu diagram.");
  for (const [name, cases] of actors) demand(cases.length, `Tulis yang dilakukan ${name} setelah titik dua.`);
  const cases = [...new Set(actors.flatMap(([, items]) => items))];
  demand(cases.length <= 14, "Paling banyak 14 kegiatan dalam satu diagram.");
  const oval = 250;
  const wrapped = cases.map((name) => wrap(name, oval - 60));
  const h = Math.max(46, ...wrapped.map((lines) => heightOf(lines) + 4));
  const inside = cases.length * (h + 14) + 52;
  const right = actors.filter((_, index) => index % 2 === 1);
  const left = actors.filter((_, index) => index % 2 === 0);
  const height = Math.max(inside + 24, Math.max(left.length, right.length) * 130 + 24);
  const x = WIDTH / 2;
  const top = (height - inside) / 2;
  const sketch = new Sketch();
  sketch.box(x - 165, top, 330, inside, { fill: "#fff" });
  sketch.text(wrap(system, 310)[0], x, top + 22, { bold: true });
  const yOf = (index: number) => top + 44 + index * (h + 14) + h / 2;
  for (const [group, side] of [[left, -1], [right, 1]] as const)
    group.forEach(([name, items], index) => {
      const ax = x + side * 285;
      const ay = ((index + 0.5) * height) / group.length;
      for (const item of items) sketch.line([[ax - side * 24, ay], [x + (side * oval) / 2, yOf(cases.indexOf(item))]]);
      sketch.add(`<circle cx="${ax}" cy="${round(ay - 26)}" r="9" fill="#fff" stroke="${LINE}" stroke-width="1.8"/>`);
      sketch.line([[ax, ay - 17], [ax, ay + 8]], { width: 1.8 });
      sketch.line([[ax - 15, ay - 7], [ax + 15, ay - 7]], { width: 1.8 });
      sketch.line([[ax - 12, ay + 25], [ax, ay + 8], [ax + 12, ay + 25]], { width: 1.8 });
      const label = wrap(name, 130);
      sketch.text(label, ax, ay + 34 + label.length * 9, { halo: true });
    });
  cases.forEach((_, index) => {
    sketch.add(
      `<ellipse cx="${x}" cy="${round(yOf(index))}" rx="${oval / 2}" ry="${round(h / 2)}" fill="${FILL}" stroke="${LINE}" stroke-width="1.5"/>`,
    );
    sketch.text(wrapped[index], x, yOf(index));
  });
  return sketch.finish(WIDTH, height);
}

// --------------------------------------------------------------------- grafik

type Data = { first: string; names: string[]; labels: string[]; values: number[][] };

function readData(text: string): Data {
  const rows = linesOf(text).map((row) =>
    (row.includes("\t") ? row.split("\t") : row.split(";")).map((cell) => cell.trim()),
  );
  demand(rows.length > 1, "Grafik perlu judul kolom dan minimal satu baris data.");
  const [[first, ...names], ...body] = rows;
  demand(names.length, "Beri minimal satu kolom angka, dipisah titik koma.");
  demand(names.length <= 4, "Grafik paling banyak 4 deret supaya tetap terbaca. Bagi menjadi dua grafik.");
  demand(body.length <= 40, "Grafik paling banyak 40 baris data.");
  const values = body.map((row) =>
    names.map((name, index) => {
      const value = parseNumber(row[index + 1] ?? "");
      if (value === null) throw new Error(`Nilai ${name || `kolom ${index + 2}`} pada ${row[0] || "satu baris"} bukan angka.`);
      return value;
    }),
  );
  return { first, names, labels: body.map((row) => row[0]), values };
}

/** Batas dan jarak garis bantu yang bulat. */
function ticks(low: number, high: number): number[] {
  const raw = (high - low || Math.abs(high) || 1) / 5;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= raw * 0.999)!;
  const from = Math.floor(low / step + 1e-9);
  const to = Math.ceil(high / step - 1e-9);
  return Array.from({ length: Math.max(1, to - from) + 1 }, (_, i) => (from + i) * step);
}

function legend(sketch: Sketch, names: string[], width: number, shape: ChartShape) {
  if (names.length < 2) return 0;
  const sizes = names.map((name) => widthOf(name, 14) + 44);
  let x = (width - sizes.reduce((sum, size) => sum + size, 0)) / 2;
  names.forEach((name, index) => {
    if (shape === "garis") {
      sketch.line([[x, 16], [x + 22, 16]], { color: SERIES[index], width: 2.5 });
      marker(sketch, index, x + 11, 16);
    } else sketch.add(`<rect x="${round(x + 6)}" y="9" width="14" height="14" rx="2" fill="${SERIES[index]}"/>`);
    sketch.text(name, x + 28, 16, { size: 14, anchor: "start" });
    x += sizes[index];
  });
  return 28;
}

/** Bentuk titik berbeda, supaya deretnya tetap terbaca saat dicetak hitam putih. */
function marker(sketch: Sketch, index: number, x: number, y: number) {
  const color = SERIES[index];
  if (index === 0)
    sketch.add(`<circle cx="${round(x)}" cy="${round(y)}" r="5" fill="${color}" stroke="#fff" stroke-width="1.5"/>`);
  else if (index === 1)
    sketch.add(`<rect x="${round(x - 5)}" y="${round(y - 5)}" width="10" height="10" fill="${color}" stroke="#fff" stroke-width="1.5"/>`);
  else if (index === 2) sketch.polygon([[x, y - 6.5], [x + 6, y + 5], [x - 6, y + 5]], color, "#fff");
  else sketch.polygon([[x, y - 7], [x + 7, y], [x, y + 7], [x - 7, y]], color, "#fff");
}

function axes(data: Data, axis: string, shape: "batang" | "garis"): Picture {
  const { names, labels, values, first } = data;
  const sketch = new Sketch();
  const all = values.flat();
  const [low, high] = [Math.min(...all), Math.max(...all)];
  // Batang selalu mulai dari nol. Garis boleh mendekat ke datanya.
  const scale = ticks(shape === "batang" ? Math.min(0, low) : low, shape === "batang" ? Math.max(0, high) : high);
  const [bottom, top] = [scale[0], scale.at(-1)!];
  const tickText = scale.map((value) => formatNumber(Math.round(value * 1e6) / 1e6));
  const width = labels.length > 14 ? 860 : WIDTH;
  const left = Math.max(...tickText.map((text) => widthOf(text, 13))) + (axis ? 44 : 20);
  const right = width - 18;
  const step = (right - left) / labels.length;
  const every = Math.ceil(labels.length / 20);
  const lines = labels.map((label) => wrap(label, Math.max(26, step * every - 8), 13).slice(0, 3));
  const upper = legend(sketch, names, width, shape) + 26;
  const plot = 270;
  const y = (value: number) => upper + plot - ((value - bottom) / (top - bottom)) * plot;

  scale.forEach((value, index) => {
    const base = value === 0 || (index === 0 && bottom > 0);
    sketch.line([[left, y(value)], [right, y(value)]], { color: base ? "#7a7a7a" : GRID, width: base ? 1.4 : 1 });
    sketch.text(tickText[index], left - 8, y(value), { size: 13, anchor: "end", color: SOFT });
  });
  const under = upper + plot;
  const deepest = Math.max(...lines.map((line) => line.length));
  lines.forEach((line, index) => {
    if (index % every === 0) sketch.text(line, left + (index + 0.5) * step, under + 8 + line.length * 8.5, { size: 13 });
  });
  const captionY = under + 18 + deepest * 16 + 8;
  if (first) sketch.text(first, (left + right) / 2, captionY, { size: 14, bold: true });
  if (axis)
    sketch.add(
      `<g transform="translate(14 ${round(upper + plot / 2)}) rotate(-90)"><text text-anchor="middle" font-size="14" font-weight="bold" fill="${INK}" y="5">${escape(axis)}</text></g>`,
    );

  const labelled = labels.length * names.length <= 16;
  if (shape === "batang") {
    const group = Math.min(step * 0.76, names.length * 58);
    const bar = group / names.length;
    values.forEach((row, index) =>
      row.forEach((value, series) => {
        const x = left + (index + 0.5) * step - group / 2 + series * bar + 1;
        const [from, to] = [y(Math.max(0, value)), y(Math.min(0, value))];
        sketch.add(
          `<rect x="${round(x)}" y="${round(from)}" width="${round(bar - 2)}" height="${round(Math.max(1, to - from))}" rx="2" fill="${SERIES[series]}"/>`,
        );
        if (labelled && widthOf(formatNumber(value), 12.5) < bar + 8)
          sketch.text(formatNumber(value), x + bar / 2 - 1, value < 0 ? to + 10 : from - 10, { size: 12.5, halo: true });
      }),
    );
  } else {
    names.forEach((_, series) => {
      const points = values.map((row, index): Point => [left + (index + 0.5) * step, y(row[series])]);
      sketch.line(points, { color: SERIES[series], width: 2.5 });
      points.forEach(([px, py]) => marker(sketch, series, px, py));
    });
    if (names.length === 1 && labelled)
      values.forEach(([value], index) =>
        sketch.text(formatNumber(value), left + (index + 0.5) * step, y(value) - 15, { size: 12.5, halo: true }),
      );
    else
      // Pada garis yang berdekatan, cukup nilai terakhir yang ditulis.
      names.forEach((_, series) => {
        const value = values.at(-1)![series];
        const near = values.at(-1)!.some((other, i) => i < series && Math.abs(y(other) - y(value)) < 24);
        sketch.text(formatNumber(value), left + (labels.length - 0.5) * step + 12, y(value) + (near ? 12 : -2), {
          size: 12.5,
          anchor: "start",
          halo: true,
        });
      });
  }
  return sketch.finish(width, captionY + (first ? 18 : 0));
}

function pie(data: Data): Picture {
  const values = data.values.map((row) => row[0]);
  demand(values.every((value) => value >= 0), "Grafik lingkaran tidak bisa memuat angka negatif. Pakai grafik batang.");
  demand(values.length <= 6, "Grafik lingkaran paling banyak 6 bagian. Pakai grafik batang.");
  const total = values.reduce((sum, value) => sum + value, 0);
  demand(total, "Jumlah semua angkanya nol.");
  const sketch = new Sketch();
  const shares = values.map((value) => value / total);
  const turns = shares.map((_, index) => shares.slice(0, index).reduce((sum, share) => sum + share, 0));
  const direction = (turn: number) => (turn - 0.25) * Math.PI * 2;
  const [x, r] = [WIDTH / 2, 130];
  // Label tiap sisi diurutkan dari atas, lalu diberi jarak supaya tidak bertumpuk.
  const labels = shares
    .map((share, index) => {
      const middle = direction(turns[index] + share / 2);
      return { index, middle, side: Math.cos(middle) < -1e-9 ? -1 : 1, y: (r + 24) * Math.sin(middle) };
    })
    .filter(({ index }) => shares[index] > 0);
  for (const side of [-1, 1]) {
    const own = labels.filter((label) => label.side === side).sort((a, b) => a.y - b.y);
    for (let i = 1; i < own.length; i += 1) own[i].y = Math.max(own[i].y, own[i - 1].y + 40);
    const over = own.length ? Math.max(0, own.at(-1)!.y - (r + 24)) : 0;
    for (const label of own) label.y -= over;
    for (let i = own.length - 2; i >= 0; i -= 1) own[i].y = Math.min(own[i].y, own[i + 1].y - 40);
  }
  const top = Math.min(-r - 14, ...labels.map((label) => label.y - 26));
  const y = -top;
  const at = (radius: number, angle: number): Point => [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  shares.forEach((share, index) => {
    const [a, b] = [turns[index], turns[index] + share].map((turn) => at(r, direction(turn)).map(round).join(" "));
    sketch.add(
      share > 0.9999
        ? `<circle cx="${x}" cy="${round(y)}" r="${r}" fill="${SERIES[index]}"/>`
        : `<path d="M${x} ${round(y)}L${a}A${r} ${r} 0 ${share > 0.5 ? 1 : 0} 1 ${b}Z" fill="${SERIES[index]}" stroke="#fff" stroke-width="2"/>`,
    );
  });
  for (const { index, middle, side, y: offset } of labels) {
    const [lx, ly] = [x + side * (r + 40), y + offset];
    sketch.line([at(r + 2, middle), [lx - side * 16, ly], [lx - side * 4, ly]], { color: "#8a8a8a", width: 1 });
    const anchor: Anchor = side < 0 ? "end" : "start";
    const share = (shares[index] * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 });
    sketch.text(wrap(data.labels[index], 170, 14)[0], lx, ly - 8, { size: 14, anchor, bold: true });
    sketch.text(`${formatNumber(values[index])} (${share}%)`, lx, ly + 10, { size: 13, anchor });
  }
  const bottom = Math.max(r + 14, ...labels.map((label) => label.y + 26));
  return sketch.finish(WIDTH, y + bottom);
}

/** Ubah isian menjadi gambar. Kalau isinya belum bisa digambar, pesannya siap ditampilkan. */
export function draw({ kind, text, shape, axis }: Drawing): Picture {
  switch (kind) {
    case "alir":
      return flow(text);
    case "blok":
      return blocks(text);
    case "pohon":
      return tree(text);
    case "jadwal":
      return schedule(text, axis);
    case "sebab":
      return fishbone(text);
    case "usecase":
      return caseDiagram(text);
    case "grafik": {
      const data = readData(text);
      return shape === "lingkaran" ? pie(data) : axes(data, axis, shape);
    }
  }
}

const KINDS: [RegExp, DrawingKind][] = [
  [/alir|tahapan|prosedur|proses/i, "alir"],
  [/blok|arsitektur|desain umum|rangkaian/i, "blok"],
  [/organisasi/i, "pohon"],
  [/use case/i, "usecase"],
  [/jadwal/i, "jadwal"],
  [/sebab|penyebab/i, "sebab"],
];

/** Jenis gambar yang paling mungkin dibutuhkan sebuah subbab. */
export const kindFor = (title: string): DrawingKind =>
  KINDS.find(([pattern]) => pattern.test(title))?.[1] ?? "grafik";

export function newDrawing(kind: DrawingKind, text?: string): Drawing {
  const item = DRAWINGS.find((drawing) => drawing.kind === kind)!;
  return {
    kind,
    text: text ?? item.example,
    shape: "batang",
    axis: kind === "jadwal" ? "Minggu" : "",
  };
}
