"""Hasil olahan payload yang dipakai bersama oleh mesin Word dan PowerPoint."""

from dataclasses import dataclass

from app.core.citations import Bibliography
from app.core.images import InvalidImage, PreparedImage, load_image, placeholder
from app.core.inline import parse_inline, plain_text
from app.core.numbering import AssetLabel, number_assets
from app.core.runs import Run
from app.schema import Figure, ProjectPayload


class DraftError(Exception):
    """Masalah pada draf yang bisa diperbaiki pengguna."""

    def __init__(self, errors: list[tuple[str, str]]):
        super().__init__(errors)
        self.errors = errors


@dataclass(frozen=True)
class PreparedDocument:
    payload: ProjectPayload
    labels: dict[str, AssetLabel]
    bibliography: Bibliography
    images: dict[str, PreparedImage]
    logo: PreparedImage | None
    footer: PreparedImage | None = None

    def runs(self, text: str) -> list[Run]:
        return parse_inline(text, self.labels, self.bibliography)

    def plain(self, text: str) -> str:
        return plain_text(text, self.labels, self.bibliography)

    def caption(self, block_id: str, caption: str) -> str:
        return f"{self.labels[block_id].text} {self.plain(caption)}".strip()


def make_bibliography(payload: ProjectPayload) -> Bibliography:
    return Bibliography(payload.references, payload.format.citation_style, payload.texts())


def missing_fields(payload: ProjectPayload) -> list[tuple[str, str]]:
    errors = []
    if not payload.identity.title:
        errors.append(("identity.title", "Judul wajib diisi"))
    if not payload.identity.author:
        errors.append(("identity.author", "Nama wajib diisi"))
    for index, chapter in enumerate(payload.chapters):
        if not chapter.title:
            name = "Lampiran" if chapter.role == "appendix" else f"Bab {index + 1}"
            errors.append((f"chapters.{index}.title", f"{name} belum punya judul"))
    for index, reference in enumerate(payload.references):
        if reference.type == "manual":
            if not reference.text:
                errors.append((f"references.{index}.text", f"Pustaka {index + 1} masih kosong"))
        elif not reference.title:
            errors.append((f"references.{index}.title", f"Pustaka {index + 1} belum punya judul"))
    return errors


def prepare(payload: ProjectPayload) -> PreparedDocument:
    errors = missing_fields(payload)
    labels = number_assets(payload)
    images: dict[str, PreparedImage] = {}

    def identity_image(field: str, label: str) -> PreparedImage | None:
        try:
            source = getattr(payload.identity, field)
            return load_image(source) if source else None
        except InvalidImage as error:
            errors.append((f"identity.{field}", f"{label}: {error}"))
            return None

    logo = identity_image("logo", "Logo")
    footer = identity_image("footer_image", "Gambar kaki halaman")
    for chapter in payload.chapters:
        for section in chapter.sections:
            for block in section.blocks:
                if isinstance(block, Figure) and block.image:
                    try:
                        images[block.id] = load_image(block.image)
                    except InvalidImage as error:
                        errors.append((block.id, f"{labels[block.id].text}: {error}"))
    if errors:
        raise DraftError(errors)
    return PreparedDocument(payload, labels, make_bibliography(payload), images, logo, footer)


def prepare_preview(payload: ProjectPayload) -> PreparedDocument:
    """Sama seperti prepare, tetapi isian boleh kosong dan gambar cukup ukurannya."""
    images = {
        block.id: placeholder(block.image)
        for chapter in payload.chapters
        for section in chapter.sections
        for block in section.blocks
        if isinstance(block, Figure) and block.image
    }
    footer = payload.identity.footer_image
    return PreparedDocument(
        payload,
        number_assets(payload),
        make_bibliography(payload),
        images,
        None,
        placeholder(footer) if footer else None,
    )
