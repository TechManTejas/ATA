import os
import uuid
from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, File, HTTPException, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession
from app.core.config import get_settings
from app.models.research import ResearchNote, UploadedDocument
from app.services.crypto_at_rest import decrypt_text, encrypt_bytes, encrypt_text
from app.services.document_analysis import analyze_upload
from app.services.multi_format import is_supported_multi, normalize_upload_type

router = APIRouter(prefix="/research", tags=["research"])


class ResearchNoteCreate(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    content: str = ""
    citations: list = Field(default_factory=list)
    ai_analysis: str | None = None
    source_material: list = Field(default_factory=list)


class ResearchNoteOut(BaseModel):
    id: UUID
    title: str
    content: str
    citations: list
    ai_analysis: str | None
    source_material: list

    model_config = {"from_attributes": True}


class UploadedDocOut(BaseModel):
    id: UUID
    filename: str
    content_type: str
    analysis: dict
    extracted_preview: str | None = None

    model_config = {"from_attributes": True}


@router.get("/notes", response_model=list[ResearchNoteOut])
async def list_notes(user: CurrentUser, db: DbSession) -> list[ResearchNote]:
    result = await db.execute(
        select(ResearchNote).where(ResearchNote.user_id == user.id).order_by(ResearchNote.updated_at.desc())
    )
    return list(result.scalars().all())


@router.post("/notes", response_model=ResearchNoteOut, status_code=status.HTTP_201_CREATED)
async def create_note(body: ResearchNoteCreate, user: CurrentUser, db: DbSession) -> ResearchNote:
    note = ResearchNote(user_id=user.id, **body.model_dump())
    db.add(note)
    await db.flush()
    return note


@router.post("/upload", response_model=UploadedDocOut)
async def upload_document(
    user: CurrentUser,
    db: DbSession,
    file: UploadFile = File(...),
) -> dict:
    settings = get_settings()
    content_type = normalize_upload_type(file.filename, file.content_type)
    if not is_supported_multi(content_type):
        raise HTTPException(
            status_code=400,
            detail="Supported: PDF, images, DOCX, PPTX, XLSX, CSV, EML, TXT.",
        )
    data = await file.read()
    max_bytes = settings.max_upload_mb * 1024 * 1024
    if len(data) > max_bytes:
        raise HTTPException(status_code=400, detail="File too large")

    upload_root = Path(settings.upload_dir)
    upload_root.mkdir(parents=True, exist_ok=True)
    doc_id = uuid.uuid4()
    safe_name = f"{doc_id}_{os.path.basename(file.filename or 'document')}"
    path = upload_root / safe_name
    path.write_bytes(encrypt_bytes(data))

    extracted, analysis = await analyze_upload(
        data, content_type=content_type, filename=file.filename or safe_name
    )
    doc = UploadedDocument(
        id=doc_id,
        user_id=user.id,
        filename=file.filename or safe_name,
        content_type=content_type,
        storage_path=str(path),
        extracted_text=encrypt_text(extracted) if extracted else None,
        analysis=analysis,
    )
    db.add(doc)
    await db.flush()
    preview = None
    if extracted:
        preview = extracted[:500] + ("…" if len(extracted) > 500 else "")
    return {
        "id": doc.id,
        "filename": doc.filename,
        "content_type": doc.content_type,
        "analysis": doc.analysis,
        "extracted_preview": preview,
    }


@router.get("/uploads", response_model=list[UploadedDocOut])
async def list_uploads(user: CurrentUser, db: DbSession) -> list[dict]:
    result = await db.execute(
        select(UploadedDocument)
        .where(UploadedDocument.user_id == user.id)
        .order_by(UploadedDocument.created_at.desc())
    )
    docs = result.scalars().all()
    out = []
    for d in docs:
        preview = None
        try:
            plain = decrypt_text(d.extracted_text) if d.extracted_text else None
        except ValueError:
            plain = None
        if plain:
            preview = plain[:500] + ("…" if len(plain) > 500 else "")
        out.append(
            {
                "id": d.id,
                "filename": d.filename,
                "content_type": d.content_type,
                "analysis": d.analysis,
                "extracted_preview": preview,
            }
        )
    return out
