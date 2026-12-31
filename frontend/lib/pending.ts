/** File yang dijatuhkan di halaman depan, untuk dibaca begitu editornya terbuka. */
let waiting: File | null = null;

export function leaveFile(file: File): void {
  waiting = file;
}

export function takeFile(): File | null {
  const file = waiting;
  waiting = null;
  return file;
}

/** Judul dan poin yang diketik di halaman depan. */
export type Points = { title: string; text: string };
let points: Points | null = null;

export function leavePoints(next: Points): void {
  points = next;
}

export function takePoints(): Points | null {
  const left = points;
  points = null;
  return left;
}

export const isReportFile = (file: File) => /\.(docx?|laporben|json)$/i.test(file.name);
export const isBackupFile = (file: File) => /\.(laporben|json)$/i.test(file.name);

/** Baca satu permintaan dari alamat, lalu hapus supaya tidak terulang saat halaman dimuat ulang. */
export function takeQuery(name: string): string | null {
  const query = new URLSearchParams(window.location.search);
  const value = query.get(name);
  if (value === null) return null;
  query.delete(name);
  const rest = query.toString();
  window.history.replaceState(null, "", window.location.pathname + (rest && `?${rest}`));
  return value;
}
