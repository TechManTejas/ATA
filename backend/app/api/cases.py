import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from app.api.deps import CurrentUser, DbSession
from app.core.config import get_settings
from app.models.case import Case, CaseFolder, CaseStatus
from app.models.conversation import Conversation, ConversationMode
from app.models.research import UploadedDocument
from app.services.case_access import accessible_case_ids, get_access_grant, grant_from_case, require_case_access
from app.services.crypto_at_rest import decrypt_text, encrypt_bytes, encrypt_text
from app.services.document_analysis import analyze_upload
from app.services.multi_format import is_supported_multi, normalize_upload_type

router = APIRouter(prefix="/cases", tags=["cases"])


class CaseCreate(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    jurisdiction: str | None = None
    summary: str | None = None


class CaseUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=300)
    jurisdiction: str | None = None
    summary: str | None = None
    strategy: str | None = None
    status: CaseStatus | None = None


class CaseDocOut(BaseModel):
    id: UUID
    filename: str
    content_type: str
    doc_kind: str
    folder_id: UUID | None = None
    version: int = 1
    parent_document_id: UUID | None = None
    analysis: dict
    extracted_preview: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class FolderOut(BaseModel):
    id: UUID
    name: str
    parent_id: UUID | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class FolderCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    parent_id: UUID | None = None


class CaseOut(BaseModel):
    id: UUID
    title: str
    status: CaseStatus
    jurisdiction: str | None = None
    summary: str | None = None
    strategy: str | None = None
    data_region: str = "IN"
    document_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class CaseDetail(CaseOut):
    documents: list[CaseDocOut] = Field(default_factory=list)
    folders: list[FolderOut] = Field(default_factory=list)
    rollup: dict = Field(default_factory=dict)
    parties: list = Field(default_factory=list)
    issues: list = Field(default_factory=list)
    exhibits: list = Field(default_factory=list)
    timeline: list = Field(default_factory=list)
    my_role: str = "owner"
    folder_scope: str | None = None


class TalkFromCaseOut(BaseModel):
    conversation_id: UUID
    case_id: UUID
    title: str


def _doc_out(d: UploadedDocument) -> dict:
    preview = None
    plain = decrypt_text(d.extracted_text)
    if plain:
        preview = plain[:500] + ("…" if len(plain) > 500 else "")
    return {
        "id": d.id,
        "filename": d.filename,
        "content_type": d.content_type,
        "doc_kind": d.doc_kind or "evidence",
        "folder_id": d.folder_id,
        "version": d.version or 1,
        "parent_document_id": d.parent_document_id,
        "analysis": d.analysis or {},
        "extracted_preview": preview,
        "created_at": d.created_at,
    }


def _case_list_item(case: Case, count: int) -> dict:
    return {
        "id": case.id,
        "title": case.title,
        "status": case.status,
        "jurisdiction": case.jurisdiction,
        "summary": case.summary,
        "strategy": getattr(case, "strategy", None),
        "data_region": getattr(case, "data_region", None) or "IN",
        "document_count": int(count or 0),
        "created_at": case.created_at,
        "updated_at": case.updated_at,
    }


def _rollup(docs: list[UploadedDocument]) -> dict:
    provisions: list[dict] = []
    articles: list[dict] = []
    next_steps: list[str] = []
    seen_prov: set[str] = set()
    seen_art: set[str] = set()
    for d in docs:
        analysis = d.analysis or {}
        for p in analysis.get("provisions") or []:
            ref = (p.get("ref") if isinstance(p, dict) else str(p)) or ""
            key = ref.lower()
            if ref and key not in seen_prov:
                seen_prov.add(key)
                provisions.append(p if isinstance(p, dict) else {"ref": ref, "why": "", "confidence": "medium"})
        for a in analysis.get("articles") or []:
            ref = (a.get("ref") if isinstance(a, dict) else str(a)) or ""
            key = ref.lower()
            if ref and key not in seen_art:
                seen_art.add(key)
                articles.append(a if isinstance(a, dict) else {"ref": ref, "why": "", "confidence": "medium"})
        for step in analysis.get("next_steps") or []:
            if step and step not in next_steps:
                next_steps.append(str(step))
    return {
        "provisions": provisions[:30],
        "articles": articles[:20],
        "next_steps": next_steps[:15],
        "document_count": len(docs),
    }


@router.get("", response_model=list[CaseOut])
async def list_cases(user: CurrentUser, db: DbSession) -> list[dict]:
    ids = await accessible_case_ids(db, user.id)
    if not ids:
        return []
    rows = (
        await db.execute(
            select(Case, func.count(UploadedDocument.id))
            .outerjoin(UploadedDocument, UploadedDocument.case_id == Case.id)
            .where(Case.id.in_(ids), Case.deleted_at.is_(None))
            .group_by(Case.id)
            .order_by(Case.updated_at.desc())
        )
    ).all()
    return [_case_list_item(case, count) for case, count in rows]


@router.post("", response_model=CaseOut, status_code=status.HTTP_201_CREATED)
async def create_case(body: CaseCreate, user: CurrentUser, db: DbSession) -> dict:
    settings = get_settings()
    case = Case(
        user_id=user.id,
        title=body.title.strip(),
        jurisdiction=body.jurisdiction,
        summary=body.summary,
        status=CaseStatus.open,
        data_region=settings.data_residency_region or "IN",
    )
    db.add(case)
    await db.flush()
    return _case_list_item(case, 0)


@router.get("/procedures")
async def list_case_procedures(user: CurrentUser) -> list:
    from app.agents.procedure_graph import list_procedures

    return list_procedures()


@router.get("/{case_id}", response_model=CaseDetail)
async def get_case(case_id: UUID, user: CurrentUser, db: DbSession) -> dict:
    case = await require_case_access(db, user.id, case_id, min_role="viewer", with_docs=True)
    docs = list(case.documents or [])
    folders = list(case.folders or [])
    grant = grant_from_case(case) or await get_access_grant(db, user.id, case_id)
    return {
        **_case_list_item(case, len(docs)),
        "my_role": grant.role if grant else "viewer",
        "folder_scope": str(grant.folder_id) if grant and grant.folder_id else None,
        "documents": [_doc_out(d) for d in docs],
        "folders": [
            {"id": f.id, "name": f.name, "parent_id": f.parent_id, "created_at": f.created_at} for f in folders
        ],
        "rollup": _rollup(docs),
        "parties": [
            {
                "id": p.id,
                "name": p.name,
                "role": p.role,
                "notes": p.notes,
                "created_at": p.created_at,
                "updated_at": p.updated_at,
            }
            for p in (case.parties or [])
        ],
        "issues": [
            {
                "id": i.id,
                "title": i.title,
                "status": i.status,
                "priority": i.priority,
                "authorities": i.authorities or [],
                "outline": i.outline,
                "created_at": i.created_at,
                "updated_at": i.updated_at,
            }
            for i in (case.issues or [])
        ],
        "exhibits": [
            {
                "id": x.id,
                "exhibit_no": x.exhibit_no,
                "label": x.label,
                "document_id": x.document_id,
                "event_date": x.event_date.isoformat() if x.event_date else None,
                "notes": x.notes,
                "binder_order": x.binder_order,
                "created_at": x.created_at,
            }
            for x in (case.exhibits or [])
        ],
        "timeline": [
            {
                "id": e.id,
                "title": e.title,
                "event_date": e.event_date.isoformat() if e.event_date else None,
                "description": e.description,
                "source_document_id": e.source_document_id,
                "exhibit_id": e.exhibit_id,
                "created_at": e.created_at,
            }
            for e in (case.timeline_events or [])
        ],
    }


@router.patch("/{case_id}", response_model=CaseOut)
async def update_case(case_id: UUID, body: CaseUpdate, user: CurrentUser, db: DbSession) -> dict:
    case = await require_case_access(db, user.id, case_id, min_role="editor", with_docs=True)
    data = body.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(case, k, v)
    case.updated_at = datetime.now(timezone.utc)
    await db.flush()
    return _case_list_item(case, len(case.documents or []))


@router.delete("/{case_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def delete_case(case_id: UUID, user: CurrentUser, db: DbSession) -> Response:
    case = await require_case_access(db, user.id, case_id, min_role="owner")
    case.deleted_at = datetime.now(timezone.utc)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{case_id}/folders", response_model=FolderOut, status_code=status.HTTP_201_CREATED)
async def create_folder(case_id: UUID, body: FolderCreate, user: CurrentUser, db: DbSession) -> CaseFolder:
    case = await require_case_access(db, user.id, case_id, min_role="editor")
    if body.parent_id:
        parent = (
            await db.execute(
                select(CaseFolder).where(CaseFolder.id == body.parent_id, CaseFolder.case_id == case_id)
            )
        ).scalar_one_or_none()
        if not parent:
            raise HTTPException(status_code=404, detail="Parent folder not found")
    folder = CaseFolder(
        case_id=case_id,
        user_id=case.user_id,
        name=body.name.strip(),
        parent_id=body.parent_id,
    )
    db.add(folder)
    await db.flush()
    return folder


@router.post("/{case_id}/documents", response_model=CaseDocOut)
async def upload_case_document(
    case_id: UUID,
    user: CurrentUser,
    db: DbSession,
    file: UploadFile = File(...),
    doc_kind: str = Form("evidence"),
    folder_id: str | None = Form(None),
    replace_document_id: str | None = Form(None),
) -> dict:
    case = await require_case_access(db, user.id, case_id, min_role="editor")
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
        raise HTTPException(status_code=400, detail=f"File too large (max {settings.max_upload_mb} MB)")

    folder_uuid = UUID(folder_id) if folder_id else None
    if folder_uuid:
        folder = (
            await db.execute(
                select(CaseFolder).where(CaseFolder.id == folder_uuid, CaseFolder.case_id == case_id)
            )
        ).scalar_one_or_none()
        if not folder:
            raise HTTPException(status_code=404, detail="Folder not found")

    parent_id = None
    version = 1
    if replace_document_id:
        parent = (
            await db.execute(
                select(UploadedDocument).where(
                    UploadedDocument.id == UUID(replace_document_id),
                    UploadedDocument.case_id == case_id,
                )
            )
        ).scalar_one_or_none()
        if not parent:
            raise HTTPException(status_code=404, detail="Document to version not found")
        parent_id = parent.id
        version = int(parent.version or 1) + 1

    upload_root = Path(settings.upload_dir) / str(case.user_id) / str(case.id)
    upload_root.mkdir(parents=True, exist_ok=True)
    doc_id = uuid.uuid4()
    safe_name = f"{doc_id}_{os.path.basename(file.filename or 'upload')}"
    path = upload_root / safe_name
    path.write_bytes(encrypt_bytes(data))

    try:
        extracted, analysis = await analyze_upload(
            data, content_type=content_type, filename=file.filename or safe_name
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not analyse file: {exc}") from exc

    kind = (doc_kind or "evidence").strip().lower()[:40] or "evidence"
    doc = UploadedDocument(
        id=doc_id,
        user_id=case.user_id,
        case_id=case.id,
        folder_id=folder_uuid,
        parent_document_id=parent_id,
        version=version,
        filename=file.filename or safe_name,
        content_type=content_type,
        storage_path=str(path),
        doc_kind=kind,
        extracted_text=encrypt_text(extracted) if extracted else None,
        analysis=analysis,
    )
    db.add(doc)
    if analysis.get("summary") and (not case.summary or len(case.summary) < 40):
        case.summary = str(analysis["summary"])[:2000]
    case.updated_at = datetime.now(timezone.utc)
    await db.flush()
    return _doc_out(doc)


@router.delete(
    "/{case_id}/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response
)
async def delete_case_document(
    case_id: UUID, document_id: UUID, user: CurrentUser, db: DbSession
) -> Response:
    await require_case_access(db, user.id, case_id, min_role="editor")
    doc = (
        await db.execute(
            select(UploadedDocument).where(
                UploadedDocument.id == document_id,
                UploadedDocument.case_id == case_id,
            )
        )
    ).scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    path = Path(doc.storage_path)
    if path.exists():
        try:
            path.unlink()
        except OSError:
            pass
    await db.delete(doc)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{case_id}/talk", response_model=TalkFromCaseOut, status_code=status.HTTP_201_CREATED)
async def talk_about_case(case_id: UUID, user: CurrentUser, db: DbSession) -> dict:
    case = await require_case_access(db, user.id, case_id, min_role="viewer", with_docs=True)
    title = f"Case: {case.title}"[:300]
    conv = Conversation(
        user_id=user.id,
        case_id=case.id,
        mode=ConversationMode.citizen,
        title=title,
        language=user.preferred_language or "en",
        jurisdiction=case.jurisdiction,
        meta={"case_id": str(case.id), "case_title": case.title},
    )
    db.add(conv)
    await db.flush()
    return {"conversation_id": conv.id, "case_id": case.id, "title": conv.title}


# ——— Work products (Analysis editor) ———


class WorkProductIn(BaseModel):
    title: str = Field(min_length=1, max_length=400)
    kind: str = "analysis"
    body_html: str = ""
    body_markdown: str = ""
    new_version: bool = False


class WorkProductOut(BaseModel):
    id: UUID
    case_id: UUID
    title: str
    kind: str
    body_html: str
    body_markdown: str
    version: int
    parent_id: UUID | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


@router.get("/{case_id}/work-products", response_model=list[WorkProductOut])
async def list_work_products(case_id: UUID, user: CurrentUser, db: DbSession) -> list:
    from app.models.legal_extra import CaseWorkProduct

    await require_case_access(db, user.id, case_id, min_role="viewer")
    rows = (
        await db.execute(
            select(CaseWorkProduct)
            .where(CaseWorkProduct.case_id == case_id)
            .order_by(CaseWorkProduct.updated_at.desc())
        )
    ).scalars().all()
    return list(rows)


@router.post("/{case_id}/work-products", response_model=WorkProductOut, status_code=status.HTTP_201_CREATED)
async def create_work_product(
    case_id: UUID, body: WorkProductIn, user: CurrentUser, db: DbSession
) -> object:
    from app.models.legal_extra import CaseWorkProduct

    await require_case_access(db, user.id, case_id, min_role="editor")
    latest = (
        await db.execute(
            select(CaseWorkProduct)
            .where(CaseWorkProduct.case_id == case_id, CaseWorkProduct.kind == body.kind)
            .order_by(CaseWorkProduct.version.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    version = (latest.version + 1) if latest and body.new_version else (latest.version if latest and not body.new_version else 1)
    parent_id = latest.id if latest and body.new_version else None
    if latest and not body.new_version:
        latest.title = body.title
        latest.body_html = body.body_html
        latest.body_markdown = body.body_markdown
        latest.updated_at = datetime.now(timezone.utc)
        await db.flush()
        return latest
    wp = CaseWorkProduct(
        case_id=case_id,
        user_id=user.id,
        title=body.title,
        kind=body.kind,
        body_html=body.body_html,
        body_markdown=body.body_markdown,
        version=version,
        parent_id=parent_id,
    )
    db.add(wp)
    await db.flush()
    return wp


# ——— Extraction grid ———

DEFAULT_EXTRACT_COLUMNS = [
    {"id": "parties", "label": "Parties"},
    {"id": "effective_date", "label": "Effective date"},
    {"id": "amounts", "label": "Amounts"},
    {"id": "clauses", "label": "Clauses"},
    {"id": "jurisdiction_place", "label": "Place / PS / Court"},
]


@router.get("/{case_id}/extraction-grid")
async def get_extraction_grid(case_id: UUID, user: CurrentUser, db: DbSession) -> dict:
    case = await require_case_access(db, user.id, case_id, min_role="viewer", with_docs=True)
    meta = dict(case.meta or {})
    columns = meta.get("extraction_columns") or DEFAULT_EXTRACT_COLUMNS
    rows = []
    for d in case.documents or []:
        analysis = d.analysis or {}
        fields = dict(analysis.get("extracted_fields") or {})
        verified = bool(analysis.get("summary"))
        rows.append(
            {
                "document_id": str(d.id),
                "filename": d.filename,
                "doc_kind": d.doc_kind,
                "verified": verified,
                "fields": fields,
                "summary": analysis.get("summary"),
            }
        )
    return {"columns": columns, "rows": rows}


class ExtractionGridPatch(BaseModel):
    columns: list[dict] | None = None
    cell: dict | None = None  # {document_id, field_id, value}


@router.patch("/{case_id}/extraction-grid")
async def patch_extraction_grid(
    case_id: UUID, body: ExtractionGridPatch, user: CurrentUser, db: DbSession
) -> dict:
    case = await require_case_access(db, user.id, case_id, min_role="editor", with_docs=True)
    meta = dict(case.meta or {})
    if body.columns is not None:
        meta["extraction_columns"] = body.columns
        case.meta = meta
    if body.cell:
        doc_id = UUID(str(body.cell.get("document_id")))
        field_id = str(body.cell.get("field_id") or "")
        value = body.cell.get("value")
        doc = next((d for d in (case.documents or []) if d.id == doc_id), None)
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")
        analysis = dict(doc.analysis or {})
        fields = dict(analysis.get("extracted_fields") or {})
        fields[field_id] = value
        analysis["extracted_fields"] = fields
        doc.analysis = analysis
    case.updated_at = datetime.now(timezone.utc)
    await db.flush()
    return await get_extraction_grid(case_id, user, db)


# ——— Court pack ———


class CourtPackRequest(BaseModel):
    pack_type: str = "generic_petition"
    work_product_id: UUID | None = None
    include_vault_files: bool = True
    submit_review: bool = True


@router.post("/{case_id}/court-pack")
async def create_court_pack(
    case_id: UUID, body: CourtPackRequest, user: CurrentUser, db: DbSession
) -> dict:
    from app.models.matter import OutboundReview
    from app.services.court_packs import PACK_TYPES, build_court_pack_zip
    from app.services.crypto_at_rest import encrypt_bytes as enc_b

    case = await require_case_access(db, user.id, case_id, min_role="editor")
    pack_type = body.pack_type if body.pack_type in PACK_TYPES else "generic_petition"
    raw, filename = await build_court_pack_zip(
        db,
        case=case,
        pack_type=pack_type,
        work_product_id=body.work_product_id,
        include_vault_files=body.include_vault_files,
    )
    settings = get_settings()
    out_dir = Path(settings.upload_dir) / "packs" / str(user.id)
    out_dir.mkdir(parents=True, exist_ok=True)
    pack_id = uuid.uuid4()
    path = out_dir / f"{pack_id}_{filename}"
    path.write_bytes(enc_b(raw))

    review_id = None
    if body.submit_review:
        review = OutboundReview(
            user_id=user.id,
            case_id=case.id,
            kind="court_pack",
            status="pending",
            payload={
                "title": f"Court pack · {PACK_TYPES.get(pack_type, pack_type)}",
                "pack_type": pack_type,
                "storage_path": str(path),
                "filename": filename,
                "bytes": len(raw),
            },
        )
        db.add(review)
        await db.flush()
        review_id = str(review.id)

    return {
        "pack_id": str(pack_id),
        "filename": filename,
        "pack_type": pack_type,
        "review_id": review_id,
        "bytes": len(raw),
        "message": "Pack queued for HITL review" if review_id else "Pack written",
    }


# ——— Procedure agents ———


class ProcedureRunIn(BaseModel):
    procedure_id: str
    facts: str = ""


@router.post("/{case_id}/procedures/run")
async def run_case_procedure(
    case_id: UUID, body: ProcedureRunIn, user: CurrentUser, db: DbSession
) -> dict:
    from app.agents.procedure_graph import run_procedure
    from app.models.legal_extra import CaseWorkProduct

    case = await require_case_access(db, user.id, case_id, min_role="editor")
    result = await run_procedure(
        db,
        case_id=case_id,
        procedure_id=body.procedure_id,
        facts=body.facts or case.summary or case.title,
        jurisdiction=case.jurisdiction,
    )
    draft = result.get("draft") or {}
    md = draft.get("body_markdown") or ""
    if md:
        wp = CaseWorkProduct(
            case_id=case_id,
            user_id=user.id,
            title=draft.get("title") or f"Procedure · {body.procedure_id}",
            kind="draft",
            body_markdown=md,
            body_html=f"<pre>{md}</pre>",
            version=1,
            meta={"procedure_id": body.procedure_id},
        )
        db.add(wp)
        await db.flush()
        result["work_product_id"] = str(wp.id)
    return result

