"""Validasi, rotasi, dan pengecilan gambar sebelum masuk dokumen."""

import base64
import binascii
import io
import re
from contextlib import suppress
from dataclasses import dataclass

from PIL import Image, ImageOps, UnidentifiedImageError

MAX_SIDE = 1800
MAX_PIXELS = 40_000_000
DATA_URL = re.compile(r"^data:image/(?:png|jpe?g|webp);base64,(.+)$", re.DOTALL)


class InvalidImage(ValueError):
    pass


@dataclass(frozen=True)
class PreparedImage:
    data: bytes
    width: int
    height: int

    def stream(self) -> io.BytesIO:
        return io.BytesIO(self.data)

    def open(self) -> Image.Image:
        return Image.open(self.stream())

    def fit(self, max_width: float, max_height: float) -> tuple[float, float]:
        scale = min(max_width / self.width, max_height / self.height)
        return self.width * scale, self.height * scale


def load_image(data_url: str) -> PreparedImage:
    match = DATA_URL.match(data_url)
    if not match:
        raise InvalidImage("Gambar harus berformat PNG, JPG, atau WebP")
    try:
        raw = base64.b64decode(match[1], validate=True)
        image = Image.open(io.BytesIO(raw), formats=["PNG", "JPEG", "WEBP"])
        if image.width * image.height > MAX_PIXELS:
            raise InvalidImage("Resolusi gambar terlalu besar")
        source_format = image.format
        image.load()
    except (binascii.Error, UnidentifiedImageError, OSError, SyntaxError) as error:
        raise InvalidImage("File gambar rusak atau tidak bisa dibaca") from error

    image = ImageOps.exif_transpose(image)
    if image.mode != "RGB":
        rgba = image.convert("RGBA")
        image = Image.new("RGB", rgba.size, "white")
        image.paste(rgba, mask=rgba.getchannel("A"))
    image.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)

    buffer = io.BytesIO()
    if source_format == "PNG":
        image.save(buffer, "PNG", optimize=True)
    else:
        image.save(buffer, "JPEG", quality=88)
    return PreparedImage(buffer.getvalue(), image.width, image.height)


def placeholder(data_url: str) -> PreparedImage:
    """Gambar kosong seukuran aslinya. Pratinjau hanya mengirim awal file gambar."""
    match = DATA_URL.match(data_url)
    size = (1200, 800)
    if match:
        head = match[1][: len(match[1]) // 4 * 4]
        with suppress(ValueError, OSError, SyntaxError, Image.DecompressionBombError):
            raw = io.BytesIO(base64.b64decode(head))
            size = Image.open(raw, formats=["PNG", "JPEG", "WEBP"]).size
    scale = min(1, MAX_SIDE / max(size))
    width, height = (max(1, round(side * scale)) for side in size)
    buffer = io.BytesIO()
    Image.new("1", (width, height)).save(buffer, "PNG")
    return PreparedImage(buffer.getvalue(), width, height)
