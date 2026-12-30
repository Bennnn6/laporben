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
