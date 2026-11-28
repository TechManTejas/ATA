"""Research hub + document intelligence endpoints (Harvey-class capabilities)."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession, enforce_rate_limit
from app.models.case import Case
from app.models.research import UploadedDocument
from app.services import deep_research as research_svc
from app.services import doc_intelligence as intel_svc
from app.services import drafting as drafting_svc
from app.services.playbooks import get_playbook, list_playbooks

router = APIRouter(prefix="/intelligence", tags=["intelligence"])


class DeepResearchRequest(BaseModel):
    query: str = Field(min_length=3, max_length=4000)
    jurisdiction: str | None = None
    include_web: bool = True


class PrecedentRequest(BaseModel):
    facts: str = Field(min_length=10, max_length=20000)
    issue: str | None = None
    jurisdiction: str | None = None


class TreatmentRequest(BaseModel):
    citation: str = Field(min_length=3, max_length=500)
    proposition: str | None = None


class ContractReviewRequest(BaseModel):
    text: str | None = None
    document_id: UUID | None = None
    case_id: UUID | None = None
    focus: str | None = None


class CompareRequest(BaseModel):
    document_id_a: UUID
    document_id_b: UUID
    case_id: UUID | None = None


class ChronologyRequest(BaseModel):
    text: str | None = None
    document_id: UUID | None = None
    case_id: UUID | None = None


class DiligenceRequest(BaseModel):
    question: str = Field(min_length=3, max_length=4000)
    case_id: UUID


class DraftRequest(BaseModel):
    template_id: str
    facts: str = Field(min_length=5, max_length=20000)
    jurisdiction: str | None = None
    parties: dict[str, str] = Field(default_factory=dict)
    language: str = "en"
    extra_instructions: str | None = None
    case_id: UUID | None = None


async def _owned_doc_text(db, user_id: UUID, document_id: UUID, case_id: UUID | None = None) -> tuple[UploadedDocument, str]:
    q = select(UploadedDocument).where(UploadedDocument.id == document_id, UploadedDocument.user_id == user_id)
    if case_id:
        q = q.where(UploadedDocument.case_id == case_id)
    doc = (await db.execute(q)).scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    text = doc.extracted_text or ""
    if not text and isinstance(doc.analysis, dict):
        text = str(doc.analysis.get("extracted_text") or "")
    return doc, text


async def _case_matter_text(db, user_id: UUID, case_id: UUID) -> tuple[Case, str]:
    case = (
        await db.execute(select(Case).where(Case.id == case_id, Case.user_id == user_id, Case.deleted_at.is_(None)))
    ).scalar_one_or_none()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    docs = (
        await db.execute(
            select(UploadedDocument)
            .where(UploadedDocument.case_id == case_id, UploadedDocument.user_id == user_id)
            .order_by(UploadedDocument.created_at.desc())
        )
    ).scalars().all()
    blocks = []
    for d in docs:
        body = d.extracted_text or (d.analysis or {}).get("extracted_text") or (d.analysis or {}).get("summary") or ""
        blocks.append(f"### {d.filename}\n{body}")
    return case, "\n\n".join(blocks)


@router.post("/research")
async def deep_research_endpoint(
    body: DeepResearchRequest,
    user: CurrentUser,
    db: DbSession,
    _: None = Depends(enforce_rate_limit),
) -> dict:
    return await research_svc.deep_research(
        body.query, jurisdiction=body.jurisdiction, db=db, include_web=body.include_web
    )


@router.post("/precedents")
async def precedents_endpoint(
    body: PrecedentRequest,
    user: CurrentUser,
    db: DbSession,
    _: None = Depends(enforce_rate_limit),
) -> dict:
    return await research_svc.find_precedents(
        body.facts, jurisdiction=body.jurisdiction, issue=body.issue, db=db
    )


@router.post("/treatment")
async def treatment_endpoint(
    body: TreatmentRequest,
    user: CurrentUser,
    _: None = Depends(enforce_rate_limit),
) -> dict:
    return await research_svc.treatment_check(body.citation, proposition=body.proposition)


@router.get("/playbooks")
async def playbooks_list(user: CurrentUser) -> list[dict]:
    return list_playbooks()


@router.get("/playbooks/{playbook_id}")
async def playbooks_get(playbook_id: str, user: CurrentUser) -> dict:
    pb = get_playbook(playbook_id)
    if not pb:
        raise HTTPException(status_code=404, detail="Playbook not found")
    return pb


@router.get("/draft-templates")
async def draft_templates(user: CurrentUser) -> list[dict]:
    return drafting_svc.list_templates()


@router.post("/draft")
async def draft_endpoint(
    body: DraftRequest,
    user: CurrentUser,
    db: DbSession,
    _: None = Depends(enforce_rate_limit),
) -> dict:
    facts = body.facts
    jurisdiction = body.jurisdiction
    if body.case_id:
        case, matter = await _case_matter_text(db, user.id, body.case_id)
        jurisdiction = jurisdiction or case.jurisdiction
        facts = f"{facts}\n\nCase materials:\n{matter[:8000]}"
    try:
        return await drafting_svc.draft_document(
            body.template_id,
            facts=facts,
            jurisdiction=jurisdiction,
            parties=body.parties,
            language=body.language,
            extra_instructions=body.extra_instructions,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/contract-review")
async def contract_review_endpoint(
    body: ContractReviewRequest,
    user: CurrentUser,
    db: DbSession,
    _: None = Depends(enforce_rate_limit),
) -> dict:
    text = body.text or ""
    if body.document_id:
        _, text = await _owned_doc_text(db, user.id, body.document_id, body.case_id)
    if not text.strip():
        raise HTTPException(status_code=400, detail="Provide text or document_id with extracted content")
    return await intel_svc.contract_review(text, focus=body.focus)


@router.post("/clauses/extract")
async def clauses_extract(
    body: ContractReviewRequest,
    user: CurrentUser,
    db: DbSession,
    _: None = Depends(enforce_rate_limit),
) -> dict:
    text = body.text or ""
    if body.document_id:
        _, text = await _owned_doc_text(db, user.id, body.document_id, body.case_id)
    return await intel_svc.extract_clauses(text)


@router.post("/clauses/compare")
async def clauses_compare(
    body: CompareRequest,
    user: CurrentUser,
    db: DbSession,
    _: None = Depends(enforce_rate_limit),
) -> dict:
    doc_a, text_a = await _owned_doc_text(db, user.id, body.document_id_a, body.case_id)
    doc_b, text_b = await _owned_doc_text(db, user.id, body.document_id_b, body.case_id)
    return await intel_svc.compare_clauses(text_a, text_b, label_a=doc_a.filename, label_b=doc_b.filename)


@router.post("/chronology")
async def chronology_endpoint(
    body: ChronologyRequest,
    user: CurrentUser,
    db: DbSession,
    _: None = Depends(enforce_rate_limit),
) -> dict:
    text = body.text or ""
    if body.document_id:
        _, text = await _owned_doc_text(db, user.id, body.document_id, body.case_id)
    elif body.case_id:
        _, text = await _case_matter_text(db, user.id, body.case_id)
    if not text.strip():
        raise HTTPException(status_code=400, detail="No text available for chronology")
    return await intel_svc.extract_chronology(text)


@router.post("/diligence")
async def diligence_endpoint(
    body: DiligenceRequest,
    user: CurrentUser,
    db: DbSession,
    _: None = Depends(enforce_rate_limit),
) -> dict:
    case, matter = await _case_matter_text(db, user.id, body.case_id)
    if not matter.strip():
        raise HTTPException(status_code=400, detail="Upload documents to the case before diligence Q&A")
    return await intel_svc.diligence_qa(body.question, matter_text=matter, case_title=case.title)
