"""API LaporBen."""

import os
import re
import unicodedata

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app.core.document import DraftError, make_bibliography
from app.core.numbering import number_assets
from app.core.slides import Slide, build_slides
from app.docx_engine import render_docx
from app.pptx_engine import render_pptx
from app.schema import ProjectPayload

DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation"

app = FastAPI(title="LaporBen API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(","),
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
    expose_headers=["Content-Disposition"],
)


class PreviewRun(BaseModel):
    text: str
    italic: bool = False


class PreviewEntry(BaseModel):
    key: str
    runs: list[PreviewRun]


class Preview(BaseModel):
    assets: dict[str, str]
    citations: dict[str, str]
    bibliography: list[PreviewEntry]
    slides: list[Slide]


def error_response(errors: list[tuple[str, str]]) -> JSONResponse:
    body = {"errors": [{"path": path, "message": message} for path, message in errors]}
    return JSONResponse(body, status_code=422)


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
        assets={id_: label.text for id_, label in number_assets(payload).items()},
        citations={ref.key: bibliography.cite(ref.key) or "" for ref in payload.references},
        bibliography=[
            PreviewEntry(
                key=entry.key,
                runs=[PreviewRun(text=run.text, italic=run.italic) for run in entry.runs],
            )
            for entry in bibliography.entries
        ],
        slides=build_slides(payload),
    )


@app.post("/api/export/docx", response_class=Response)
def export_docx(payload: ProjectPayload) -> Response:
    return download(render_docx(payload), DOCX, file_name("Laporan", payload, "docx"))


@app.post("/api/export/pptx", response_class=Response)
def export_pptx(payload: ProjectPayload) -> Response:
    return download(render_pptx(payload), PPTX, file_name("Slide", payload, "pptx"))
