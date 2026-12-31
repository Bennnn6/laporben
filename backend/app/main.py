"""API LaporBen."""

import logging
import os
import re
import unicodedata
import zlib

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.datastructures import Headers
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.document import DraftError, make_bibliography
from app.core.formula import MathNode, parse_formula
from app.core.numbering import number_assets
from app.core.slides import Slide, build_slides
from app.core.themes import THEMES, ResolvedTheme, resolve_theme
from app.docx_engine import preview_pages, render_docx
from app.docx_engine.cover import cover_template
from app.pptx_engine import render_pptx
from app.schema import Equation, ProjectPayload, SlideDesign

DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation"

MAX_BODY = 30_000_000

logger = logging.getLogger("laporben")


class ReadableFailure:
    """Galat tak terduga dijawab dari dalam CORS, supaya web tidak mengiranya koneksi putus."""

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        started = False

        async def watched(message: Message) -> None:
            nonlocal started
            started = started or message["type"] == "http.response.start"
            await send(message)

        try:
            await self.app(scope, receive, watched)
        except Exception:
            logger.exception("Gagal melayani %s", scope["path"])
            if started:
                raise
            await error_response([("", "File gagal dibuat")], 500)(scope, receive, send)


class CompressedBody:
    """Terima kiriman gzip, supaya laporan bergambar banyak muat di batas 4,5 MB Vercel."""

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        headers = Headers(scope=scope) if scope["type"] == "http" else {}
        if headers.get("content-encoding") != "gzip":
            await self.app(scope, receive, send)
            return
        packed = await Request(scope, receive).body()
        reader = zlib.decompressobj(wbits=31)
        try:
            body = reader.decompress(packed, MAX_BODY + 1)
        except zlib.error:
            await error_response([("", "Kiriman rusak")], 400)(scope, receive, send)
            return
        if len(body) > MAX_BODY:
            await error_response([("", "Laporan terlalu besar")], 413)(scope, receive, send)
            return
        kept = [
            (name, value)
            for name, value in scope["headers"]
            if name not in (b"content-encoding", b"content-length")
        ]
        scope = {**scope, "headers": [*kept, (b"content-length", str(len(body)).encode())]}

        async def unpacked() -> Message:
            return {"type": "http.request", "body": body, "more_body": False}

        await self.app(scope, unpacked, send)


app = FastAPI(title="LaporBen API", version="0.1.0")
app.add_middleware(ReadableFailure)
app.add_middleware(CompressedBody)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(","),
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Content-Encoding"],
    expose_headers=["Content-Disposition"],
)


class PreviewRun(BaseModel):
    text: str
    italic: bool = False


class PreviewEntry(BaseModel):
    key: str
    runs: list[PreviewRun]


class CoverPiece(BaseModel):
    text: str
    field: str | None
    caps: bool


class CoverLine(BaseModel):
    text: str
    parts: list[CoverPiece]
    size: int
    bold: bool
    italic: bool = False
    apart: bool = False


class Preview(BaseModel):
    cover: list[list[CoverLine]]
    """Kelompok baris sampul. Kelompok kosong adalah tempat logo."""
    assets: dict[str, str]
    equations: dict[str, MathNode]
    citations: dict[str, str]
    bibliography: list[PreviewEntry]
    slides: list[Slide]
    theme: ResolvedTheme


class PageNumbers(BaseModel):
    starts: dict[str, str]
    """Nomor halaman menurut id bab, subbab, gambar, tabel, dan halaman awal."""
    sheets: dict[str, str]
    """Nomor halaman tiap lembar di editor, misalnya "3-5"."""


class DesignSample(BaseModel):
    theme: ResolvedTheme
    slides: list[Slide]


def error_response(errors: list[tuple[str, str]], status: int = 422) -> JSONResponse:
    body = {"errors": [{"path": path, "message": message} for path, message in errors]}
    return JSONResponse(body, status_code=status)


@app.exception_handler(DraftError)
def draft_error(_: Request, error: DraftError) -> JSONResponse:
    return error_response(error.errors)


@app.exception_handler(RequestValidationError)
def validation_error(_: Request, error: RequestValidationError) -> JSONResponse:
    found = []
    for item in error.errors():
        path = ".".join(str(part) for part in item["loc"][1:])
        if item["type"] == "string_too_long":
            message = f"Teks terlalu panjang, maksimal {item['ctx']['max_length']} karakter"
        elif item["type"] == "too_long":
            message = f"Terlalu banyak isian, maksimal {item['ctx']['max_length']}"
        elif item["type"] == "value_error":
            message = str(item["ctx"]["error"])
        else:
            message = "Isian tidak valid"
        found.append((path, message))
    return error_response(found)


def file_name(prefix: str, payload: ProjectPayload, extension: str) -> str:
    def clean(text: str) -> str:
        ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
        return re.sub(r"[^A-Za-z0-9]+", "-", ascii_text).strip("-")

    title = clean(payload.identity.title)[:60].rstrip("-")
    parts = [prefix, clean(payload.identity.student_id), title]
    return "_".join(filter(None, parts)) + f".{extension}"


def download(content: bytes, media_type: str, name: str) -> Response:
    headers = {"Content-Disposition": f'attachment; filename="{name}"'}
    return Response(content, media_type=media_type, headers=headers)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/preview")
def preview(payload: ProjectPayload) -> Preview:
    bibliography = make_bibliography(payload)
    return Preview(
        cover=[
            [
                CoverLine(**line._asdict(), parts=[CoverPiece(**part._asdict()) for part in parts])
                for line, parts in group
            ]
            for group in cover_template(payload)
        ],
        assets={id_: label.text for id_, label in number_assets(payload).items()},
        equations={
            block.id: parse_formula(block.text)
            for chapter in payload.chapters
            for section in chapter.sections
            for block in section.blocks
            if isinstance(block, Equation) and block.text
        },
        citations={ref.key: bibliography.cite(ref.key) or "" for ref in payload.references},
        bibliography=[
            PreviewEntry(
                key=entry.key,
                runs=[PreviewRun(text=run.text, italic=run.italic) for run in entry.runs],
            )
            for entry in bibliography.entries
        ],
        slides=build_slides(payload) if payload.slides.enabled else [],
        theme=resolve_theme(payload.slides),
    )


@app.post("/api/pages")
def pages(payload: ProjectPayload) -> PageNumbers:
    """Terpisah dari pratinjau, karena seluruh dokumen Word harus disusun dulu."""
    numbering = preview_pages(payload)
    return PageNumbers(starts=numbering.starts, sheets=numbering.sheets)


@app.post("/api/designs")
def designs(payload: ProjectPayload) -> list[DesignSample]:
    """Slide judul dan satu slide isi dalam semua desain, untuk dipilih pengguna."""
    samples = []
    for name in THEMES:
        design = SlideDesign(theme=name, accent=payload.slides.accent)
        slides = build_slides(payload.model_copy(update={"slides": design}))
        content = next(
            (s for s in slides if any(p.block_id for c in s.columns for p in c.points)), None
        )
        shown = [slides[0], *([content] if content else [])]
        samples.append(DesignSample(theme=resolve_theme(design), slides=shown))
    return samples


@app.post("/api/export/docx", response_class=Response)
def export_docx(payload: ProjectPayload) -> Response:
    return download(render_docx(payload), DOCX, file_name("Laporan", payload, "docx"))


@app.post("/api/export/pptx", response_class=Response)
def export_pptx(payload: ProjectPayload) -> Response:
    return download(render_pptx(payload), PPTX, file_name("Slide", payload, "pptx"))
