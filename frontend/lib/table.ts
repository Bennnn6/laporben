/** Baca sel yang disalin dari Excel atau Google Sheets. */
export function parseClipboardTable(text: string): string[][] | null {
  if (!text.includes("\t")) return null;
  return text
    .replace(/\r/g, "")
    .replace(/\n$/, "")
    .split("\n")
    .map((line) => line.split("\t").map((cell) => cell.trim()));
}

export function pasteInto(grid: string[][], row: number, column: number, cells: string[][]) {
  const width = Math.min(12, Math.max(grid[0].length, column + Math.max(...cells.map((r) => r.length))));
  const height = Math.max(grid.length, row + cells.length);
  return Array.from({ length: height }, (_, r) =>
    Array.from({ length: width }, (_, c) => cells[r - row]?.[c - column] ?? grid[r]?.[c] ?? ""),
  );
}

/** Kolom angka diratakan tengah, sama seperti di file Word dan PowerPoint. */
export function numericColumns(rows: string[][]): boolean[] {
  return (rows[0] ?? []).map((_, column) => {
    const filled = rows.map((row) => row[column]).filter(Boolean);
    return filled.length > 0 && filled.every((cell) => /^[-+−%°\s]*\d[\d.,]*[%°\s]*$/.test(cell));
  });
}

/** Angka gaya Indonesia: "Rp1.250.000", "0,5", "22%", atau "3 m". */
export function parseNumber(text: string): number | null {
  const match = /^[-−]?\s*(?:rp\.?\s*)?([-−]?\d[\d.,]*)\s*[%°\p{L}/²³]*$/iu.exec(text.trim());
  if (!match) return null;
  let digits = match[1].replace(/[.,]$/, "").replace("−", "-");
  const decimal =
    digits.includes(",") && digits.includes(".")
      ? digits.lastIndexOf(",") > digits.lastIndexOf(".")
        ? ","
        : "."
      : digits.includes(",")
        ? ","
        : /^-?(?:0\.|\d+\.(?!\d{3}(?:\.|$)))/.test(digits)
          ? "."
          : "";
  digits = digits.replace(/[.,]/g, (mark, at: number) =>
    mark === decimal && at === digits.lastIndexOf(decimal) ? "|" : "",
  );
  const value = Number(digits.replace("|", "."));
  if (Number.isNaN(value)) return null;
  return /^[-−]/.test(text.trim()) ? -Math.abs(value) : value;
}

export const formatNumber = (value: number) =>
  value.toLocaleString("id-ID", { maximumFractionDigits: 2 });

const RESULT_ROW = /^(?:total|jumlah|peringkat|lanjutkan)\b/i;
const isBlankRow = (row: string[]) => !row.some((cell) => cell.trim());

/** Isi nilai berbobot, total, dan peringkat pada matriks keputusan. */
function calculateMatrix(headers: string[], rows: string[][]): string[][] | null {
  const weight = headers.findIndex((name) => /bobot/i.test(name) && !/nilai/i.test(name));
  const pairs = headers.flatMap((name, column) =>
    /^rating/i.test(name) && /^nilai/i.test(headers[column + 1] ?? "") ? [column] : [],
  );
  if (weight < 0 || !pairs.length) return null;
  const totals = pairs.map(() => 0);
  let weights = 0;
  const filled = rows.map((row) => {
    const share = parseNumber(row[weight]);
    if (share === null) return row;
    weights += share;
    const next = [...row];
    pairs.forEach((column, index) => {
      const rating = parseNumber(row[column]);
      if (rating === null) return;
      const value = (share * rating) / 100;
      totals[index] += value;
      next[column + 1] = formatNumber(value);
    });
    return next;
  });
  if (!totals.some(Boolean)) return null;
  const rounded = totals.map((total) => Math.round(total * 100) / 100);
  const best = Math.max(...rounded);
  const line = (name: string, value: (total: number) => string) => {
    const row = headers.map(() => "");
    row[0] = name;
    pairs.forEach((column, index) => {
      row[column + 1] = value(rounded[index]);
    });
    return row;
  };
  const total = line("Total nilai", formatNumber);
  total[weight] = `${formatNumber(weights)}%`;
  return [
    ...filled,
    total,
    line("Peringkat", (value) => String(1 + rounded.filter((other) => other > value).length)),
    line("Lanjutkan?", (value) => (value === best ? "Ya" : "Tidak")),
  ];
}

/** Kolom hasil yang dihitung dari kolom lain di baris yang sama. */
function calculateRows(headers: string[], rows: string[][]): string[][] | null {
  const find = (pattern: RegExp) => headers.findIndex((name) => pattern.test(name));
  const fill = (target: number, value: (row: string[]) => number | null) =>
    rows.map((row) => {
      const result = value(row);
      return result === null ? row : row.with(target, formatNumber(result));
    });
  const [measured, truth, gap, error] = [/hasil ukur|terukur/i, /acuan|teori/i, /selisih/i, /galat|error/i].map(find);
  if (measured >= 0 && truth >= 0 && (gap >= 0 || error >= 0)) {
    const difference = (row: string[]) => {
      const [a, b] = [parseNumber(row[measured]), parseNumber(row[truth])];
      return a === null || b === null ? null : Math.abs(a - b);
    };
    if (gap >= 0) rows = fill(gap, difference);
    if (error >= 0)
      rows = fill(error, (row) => {
        const base = parseNumber(row[truth]);
        const value = difference(row);
        return value === null || !base ? null : (value / Math.abs(base)) * 100;
      });
    return rows;
  }
  const scale = headers.flatMap((name, column) => (/^[1-9]$/.test(name.trim()) ? [column] : []));
  const mean = find(/rata-rata|rerata/i);
  if (scale.length > 1 && mean >= 0)
    return fill(mean, (row) => {
      const counts = scale.map((column) => parseNumber(row[column]) ?? 0);
      const all = counts.reduce((sum, count) => sum + count, 0);
      const weighted = counts.reduce((sum, count, i) => sum + count * Number(headers[scale[i]]), 0);
      return all ? weighted / all : null;
    });
  return null;
}

/** Hitung jumlah kali harga, total, dan matriks keputusan. Null kalau tidak ada yang bisa dihitung. */
export function calculate(headers: string[], source: string[][]): string[][] | null {
  const rows = source.filter((row) => !isBlankRow(row) && !RESULT_ROW.test(row[0].trim()));
  if (!rows.length) return null;
  const matrix = calculateMatrix(headers, rows);
  if (matrix) return matrix;
  const direct = calculateRows(headers, rows);
  if (direct) return direct.some((row, index) => row !== rows[index]) ? direct : null;

  const find = (pattern: RegExp, except?: RegExp) =>
    headers.findIndex((name) => pattern.test(name) && !except?.test(name));
  const price = find(/harga|tarif|biaya satuan/i, /total|jumlah/i);
  const amount = find(/^(?:jumlah|volume|vol|banyak|kuantitas|qty|unit)\b/i, /harga|biaya|rp/i);
  const total = find(/total|subtotal|jumlah (?:harga|biaya)/i);
  const [plan, actual, gap] = [find(/^rencana/i), find(/^realisasi/i), find(/^selisih/i)];
  let columns = [total];
  if (price >= 0 && amount >= 0 && total >= 0) {
    for (const [index, row] of rows.entries()) {
      const [count, cost] = [parseNumber(row[amount]), parseNumber(row[price])];
      if (count !== null && cost !== null) rows[index] = row.with(total, formatNumber(count * cost));
    }
  } else if (plan >= 0 && actual >= 0 && gap >= 0) {
    for (const [index, row] of rows.entries()) {
      const [planned, spent] = [parseNumber(row[plan]), parseNumber(row[actual])];
      if (planned !== null && spent !== null)
        rows[index] = row.with(gap, formatNumber(planned - spent));
    }
    columns = [plan, actual, gap];
  } else {
    columns = [
      headers.findIndex((name, i) => i > 0 && /\brp\b|nominal|biaya|dana/i.test(name)),
    ];
  }
  if (columns[0] < 1) return null;
  const sum = headers.map(() => "");
  sum[0] = "Total";
  for (const column of columns) {
    const values = rows.flatMap((row) => parseNumber(row[column]) ?? []);
    if (!values.length) return null;
    sum[column] = formatNumber(values.reduce((all, value) => all + value, 0));
  }
  return [...rows, sum];
}

/** Data grafik dari tabel: kolom pertama jadi label, kolom angka jadi deretnya. */
export function chartText(headers: string[], source: string[][]): string | null {
  const rows = source.filter((row) => !isBlankRow(row) && !RESULT_ROW.test(row[0].trim()));
  const columns = headers
    .map((_, column) => column)
    .filter((column) => column && rows.every((row) => parseNumber(row[column]) !== null))
    .slice(0, 4);
  if (!rows.length || !columns.length) return null;
  const clean = (text: string) => text.replace(/[;\n\t*]/g, " ").trim();
  return [headers, ...rows]
    .map((row) => [0, ...columns].map((column) => clean(row[column])).join("; "))
    .join("\n");
}
