const MAX_SIDE = 1600;
const MAX_PNG_LENGTH = 500_000;

type Options = { maxSide?: number; photo?: boolean };

/**
 * Kecilkan gambar di browser supaya kiriman ke server tetap ringan.
 * Beberapa file ditumpuk menjadi satu gambar, untuk gambar yang berbagi keterangan.
 */
export async function compressImage(
  file: Blob | Blob[],
  { maxSide = MAX_SIDE, photo = false }: Options = {},
): Promise<string> {
  const files = [file].flat();
  let bitmaps: ImageBitmap[];
  try {
    bitmaps = await Promise.all(files.map((item) => createImageBitmap(item)));
  } catch {
    throw new Error("File ini tidak bisa dibaca sebagai gambar. Pakai PNG, JPG, atau WebP.");
  }
  const widest = Math.max(...bitmaps.map((bitmap) => bitmap.width));
  const heights = bitmaps.map((bitmap) => (bitmap.height * widest) / bitmap.width);
  const total = heights.reduce((sum, height) => sum + height, 0);
  const scale = Math.min(1, maxSide / Math.max(widest, total / bitmaps.length));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(widest * scale));
  canvas.height = Math.max(1, Math.round(total * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  let top = 0;
  bitmaps.forEach((bitmap, index) => {
    context.drawImage(bitmap, 0, top, canvas.width, heights[index] * scale);
    top += heights[index] * scale;
    bitmap.close();
  });

  // PNG menjaga ketajaman grafik dan tangkapan layar. Foto lebih hemat sebagai JPEG.
  if (!photo && files.some((item) => item.type === "image/png")) {
    const png = canvas.toDataURL("image/png");
    if (png.length <= MAX_PNG_LENGTH) return png;
  }
  return canvas.toDataURL("image/jpeg", photo ? 0.75 : 0.84);
}
