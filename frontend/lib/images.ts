const MAX_SIDE = 1600;
const MAX_PNG_LENGTH = 500_000;

/** Kecilkan gambar di browser supaya kiriman ke server tetap ringan. */
export async function compressImage(file: File, maxSide = MAX_SIDE): Promise<string> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("File ini tidak bisa dibaca sebagai gambar. Pakai PNG, JPG, atau WebP.");
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  // PNG menjaga ketajaman grafik dan tangkapan layar. Foto lebih hemat sebagai JPEG.
  if (file.type === "image/png") {
    const png = canvas.toDataURL("image/png");
    if (png.length <= MAX_PNG_LENGTH) return png;
  }
  return canvas.toDataURL("image/jpeg", 0.84);
}
