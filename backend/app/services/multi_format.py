"""Extract text from PDF, Office docs, spreadsheets, email, and images."""

from __future__ import annotations

import email
from email import policy
from io import BytesIO
from pathlib import Path

from app.services.document_analysis import (
    IMAGE_EXTENSIONS,
    IMAGE_TYPES,
    PDF_TYPES,
    analyze_image_bytes,
    extract_pdf_text,
)

OFFICE_TYPES = {
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "application/msword": "doc",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
    "application/vnd.ms-powerpoint": "ppt",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
    "application/vnd.ms-excel": "xls",
    "text/csv": "csv",
    "message/rfc822": "eml",
    "application/vnd.ms-outlook": "eml",
    "text/plain": "txt",
}

EXT_MAP = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".doc": "application/msword",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".ppt": "application/vnd.ms-powerpoint",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".xls": "application/vnd.ms-excel",
    ".csv": "text/csv",
    ".eml": "message/rfc822",
    ".txt": "text/plain",
    **IMAGE_EXTENSIONS,
}


def normalize_upload_type(filename: str | None, content_type: str | None) -> str:
    ct = (content_type or "").split(";")[0].strip().lower()
    if ct in PDF_TYPES or ct in IMAGE_TYPES or ct in OFFICE_TYPES:
        return "image/jpeg" if ct == "image/jpg" else ("image/tiff" if ct == "image/tif" else ct)
    name = (filename or "").lower()
    for ext, mapped in EXT_MAP.items():
        if name.endswith(ext):
            return mapped
    return ct or "application/octet-stream"


def is_supported_multi(content_type: str) -> bool:
    return content_type in PDF_TYPES or content_type in IMAGE_TYPES or content_type in OFFICE_TYPES


def extract_docx(data: bytes) -> str:
    try:
        from docx import Document
    except ImportError:
        return ""
    doc = Document(BytesIO(data))
    parts = [p.text for p in doc.paragraphs if p.text]
    for table in doc.tables:
        for row in table.rows:
            cells = [c.text.strip() for c in row.cells if c.text.strip()]
            if cells:
                parts.append(" | ".join(cells))
    return "\n".join(parts).strip()


def extract_pptx(data: bytes) -> str:
    try:
        from pptx import Presentation
    except ImportError:
        return ""
    prs = Presentation(BytesIO(data))
    parts: list[str] = []
    for i, slide in enumerate(prs.slides, 1):
        parts.append(f"--- Slide {i} ---")
        for shape in slide.shapes:
            if hasattr(shape, "text") and shape.text:
                parts.append(shape.text)
    return "\n".join(parts).strip()


def extract_xlsx(data: bytes) -> str:
    try:
        from openpyxl import load_workbook
    except ImportError:
        return ""
    wb = load_workbook(BytesIO(data), read_only=True, data_only=True)
    parts: list[str] = []
    for sheet in wb.worksheets[:20]:
        parts.append(f"--- Sheet: {sheet.title} ---")
        for row_i, row in enumerate(sheet.iter_rows(values_only=True), 1):
            if row_i > 500:
                parts.append("… truncated …")
                break
            vals = [str(c) for c in row if c is not None and str(c).strip()]
            if vals:
                parts.append(" | ".join(vals))
    return "\n".join(parts).strip()


def extract_eml(data: bytes) -> str:
    msg = email.message_from_bytes(data, policy=policy.default)
    parts = [
        f"From: {msg.get('from', '')}",
        f"To: {msg.get('to', '')}",
        f"Subject: {msg.get('subject', '')}",
        f"Date: {msg.get('date', '')}",
        "",
    ]
    if msg.is_multipart():
        for part in msg.walk():
            ctype = part.get_content_type()
            if ctype == "text/plain":
                try:
                    parts.append(part.get_content())
                except Exception:
                    payload = part.get_payload(decode=True)
                    if isinstance(payload, bytes):
                        parts.append(payload.decode(errors="ignore"))
    else:
        try:
            parts.append(msg.get_content())
        except Exception:
            payload = msg.get_payload(decode=True)
            if isinstance(payload, bytes):
                parts.append(payload.decode(errors="ignore"))
    return "\n".join(str(p) for p in parts if p is not None).strip()


def extract_txt(data: bytes) -> str:
    for enc in ("utf-8", "utf-16", "latin-1"):
        try:
            return data.decode(enc).strip()
        except UnicodeDecodeError:
            continue
    return data.decode(errors="ignore").strip()


async def extract_any(
    data: bytes,
    *,
    content_type: str,
    filename: str = "upload",
) -> tuple[str, dict]:
    """Return (text, meta). For images, may include vision analysis extras in meta."""
    meta: dict = {"format": content_type, "filename": filename}
    if content_type in PDF_TYPES:
        return extract_pdf_text(data), meta
    if content_type in IMAGE_TYPES:
        analysis = await analyze_image_bytes(data, content_type=content_type, filename=filename)
        text = str(analysis.get("extracted_text") or "")
        meta["vision_analysis"] = analysis
        return text, meta
    kind = OFFICE_TYPES.get(content_type)
    if kind == "docx" or kind == "doc":
        return extract_docx(data), meta
    if kind == "pptx" or kind == "ppt":
        return extract_pptx(data), meta
    if kind in {"xlsx", "xls", "csv"}:
        if kind == "csv":
            return extract_txt(data), meta
        return extract_xlsx(data), meta
    if kind == "eml":
        return extract_eml(data), meta
    if kind == "txt":
        return extract_txt(data), meta
    # Extension fallback
    suffix = Path(filename).suffix.lower()
    if suffix == ".docx":
        return extract_docx(data), meta
    if suffix == ".pptx":
        return extract_pptx(data), meta
    if suffix in {".xlsx", ".xlsm"}:
        return extract_xlsx(data), meta
    if suffix == ".eml":
        return extract_eml(data), meta
    if suffix == ".txt":
        return extract_txt(data), meta
    raise ValueError(f"Unsupported content type: {content_type}")
