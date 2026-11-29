"""Saved prompts, meetings, export, audit, India portals / DLSA."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import or_, select

from app.api.deps import CurrentUser, DbSession
from app.models.audit import AuditLog
from app.models.case import Case
from app.models.conversation import Conversation
from app.models.matter import OutboundReview
from app.models.workspace import MeetingNote, SavedPrompt
from app.services.audit import write_audit
from app.services.case_access import require_case_access
from app.services.citation_integrity import link_claims_to_sources
from app.services.export_docs import build_docx_bytes, build_pdf_bytes
from app.services.india_portals import legal_aid_bundle, portals_for
from app.services.meeting_intel import analyse_transcript

router = APIRouter(prefix="/workspace", tags=["workspace"])

DEFAULT_PROMPTS = [
    {
        "title": "FIR refusal — next steps",
        "body": "Police refused to register my FIR. Using my case documents, explain SP complaint and Magistrate remedies with BNSS cites.",
        "category": "firm",
        "language": "en",
    },
    {
        "title": "Draft legal notice (Hindi)",
        "body": "इन तथ्यों के आधार पर एक औपचारिक लीगल नोटिस हिंदी में लिखें। धाराएँ सही हों।",
        "category": "drafting",
        "language": "hi",
    },
    {
        "title": "Voice: dictate notice",
        "body": "Dictate a formal legal notice from what I say next. Keep citations accurate and mark placeholders.",
        "category": "voice",
        "language": "en",
    },
    {
        "title": "Contract risk scan",
        "body": "Review the selected contract for high-risk clauses and propose redlines under Indian contract practice.",
        "category": "research",
        "language": "en",
    },
]


class PromptIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=8000)
    category: str = "general"
    language: str = "en"
    is_shared_firm: bool = False


class PromptOut(BaseModel):
    id: UUID
    title: str
    body: str
    category: str
    language: str
    is_shared_firm: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class MeetingIn(BaseModel):
    transcript: str = Field(min_length=20, max_length=100000)
    title: str = "Client call"
    case_id: UUID | None = None
    language: str = "en"


class ExportIn(BaseModel):
    title: str = "A.T.A. export"
    body_markdown: str = Field(min_length=1, max_length=200000)
    citations: list = Field(default_factory=list)
    format: str = "docx"  # docx | pdf
    case_id: UUID | None = None


class CiteCheckIn(BaseModel):
    answer: str = Field(min_length=1, max_length=50000)
    sources: list = Field(default_factory=list)


class VoiceDraftIn(BaseModel):
    transcript: str = Field(min_length=5, max_length=20000)
    template_id: str = "legal_notice"
    jurisdiction: str | None = None
    language: str = "en"
    case_id: UUID | None = None


class ReviewSubmitIn(BaseModel):
    kind: str = "export"
    title: str = "A.T.A. export"
    body_markdown: str = Field(min_length=1, max_length=200000)
    citations: list = Field(default_factory=list)
    format: str = "docx"
    case_id: UUID | None = None


class ReviewDecisionIn(BaseModel):
    note: str | None = None
    override_integrity: bool = False


@router.get("/prompts", response_model=list[PromptOut])
async def list_prompts(user: CurrentUser, db: DbSession) -> list[SavedPrompt]:
    existing = (
        await db.execute(select(SavedPrompt.id).where(SavedPrompt.user_id == user.id).limit(1))
    ).scalar_one_or_none()
    if not existing:
        for p in DEFAULT_PROMPTS:
            db.add(
                SavedPrompt(
                    user_id=user.id,
                    title=p["title"],
                    body=p["body"],
                    category=p["category"],
                    language=p["language"],
                    is_shared_firm=True,
                )
            )
        await db.flush()
    rows = (
        await db.execute(
            select(SavedPrompt)
            .where(or_(SavedPrompt.user_id == user.id, SavedPrompt.is_shared_firm.is_(True)))
            .order_by(SavedPrompt.updated_at.desc())
        )
    ).scalars().all()
    # filter shared from others? keep user's + own shared seeds
    return [r for r in rows if r.user_id == user.id]


@router.post("/prompts", response_model=PromptOut, status_code=status.HTTP_201_CREATED)
async def create_prompt(body: PromptIn, user: CurrentUser, db: DbSession) -> SavedPrompt:
    row = SavedPrompt(user_id=user.id, **body.model_dump())
    db.add(row)
    await write_audit(db, user_id=user.id, action="prompt.create", resource_type="saved_prompt")
    await db.flush()
    return row


@router.delete("/prompts/{prompt_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def delete_prompt(prompt_id: UUID, user: CurrentUser, db: DbSession) -> Response:
    row = (
        await db.execute(select(SavedPrompt).where(SavedPrompt.id == prompt_id, SavedPrompt.user_id == user.id))
    ).scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="Prompt not found")
    await db.delete(row)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/meetings")
async def create_meeting(body: MeetingIn, user: CurrentUser, db: DbSession) -> dict:
    if body.case_id:
        case = await require_case_access(db, user.id, body.case_id, min_role="editor")
        case_title = case.title
    else:
        case_title = None
    await db.commit()
    analysis = await analyse_transcript(body.transcript, language=body.language, case_title=case_title)
    note = MeetingNote(
        user_id=user.id,
        case_id=body.case_id,
        title=body.title,
        transcript=body.transcript,
        analysis=analysis,
        language=body.language,
    )
    db.add(note)
    await write_audit(
        db,
        user_id=user.id,
        action="meeting.analyse",
        resource_type="meeting_note",
        meta={"case_id": str(body.case_id) if body.case_id else None},
    )
    await db.flush()
    return {
        "id": note.id,
        "title": note.title,
        "case_id": note.case_id,
        "language": note.language,
        "analysis": analysis,
        "created_at": note.created_at,
    }


@router.get("/meetings")
async def list_meetings(user: CurrentUser, db: DbSession, case_id: UUID | None = None) -> list[dict]:
    q = select(MeetingNote).where(MeetingNote.user_id == user.id).order_by(MeetingNote.created_at.desc()).limit(50)
    if case_id:
        q = q.where(MeetingNote.case_id == case_id)
    rows = (await db.execute(q)).scalars().all()
    return [
        {
            "id": r.id,
            "title": r.title,
            "case_id": r.case_id,
            "language": r.language,
            "analysis": r.analysis,
            "created_at": r.created_at,
        }
        for r in rows
    ]


def _build_export_bytes(*, title: str, body_markdown: str, citations: list, fmt: str, user_email: str, case_id) -> tuple[bytes, str, str]:
    if fmt == "pdf":
        data = build_pdf_bytes(title=title, body_markdown=body_markdown, citations=citations)
        return data, "application/pdf", "ata-export.pdf"
    data = build_docx_bytes(
        title=title,
        body_markdown=body_markdown,
        citations=citations,
        meta_lines=[f"Exported for user {user_email}", f"Case: {case_id or 'n/a'}"],
    )
    return (
        data,
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "ata-export.docx",
    )


async def _queue_review(
    *,
    db,
    user,
    kind: str,
    title: str,
    body_markdown: str,
    citations: list,
    fmt: str,
    case_id: UUID | None,
) -> tuple[OutboundReview, dict]:
    if case_id:
        await require_case_access(db, user.id, case_id, min_role="editor")
    await db.commit()
    integrity = await link_claims_to_sources(body_markdown, citations or [])
    review = OutboundReview(
        user_id=user.id,
        case_id=case_id,
        kind=kind[:40],
        payload={
            "title": title,
            "body_markdown": body_markdown,
            "citations": citations or [],
            "format": (fmt or "docx").lower(),
            "submitted_by": str(user.id),
            "submitted_by_email": user.email,
            "unsupported_count": integrity.get("unsupported_count"),
            "send_ready": integrity.get("send_ready"),
        },
        status="pending",
        integrity_score=float(integrity.get("integrity_score") or 0),
    )
    db.add(review)
    await write_audit(
        db,
        user_id=user.id,
        action="review.submit",
        resource_type="outbound_review",
        meta={"kind": kind, "integrity_score": review.integrity_score},
    )
    await db.flush()
    return review, integrity


@router.post("/export")
async def export_document(body: ExportIn, user: CurrentUser, db: DbSession) -> dict:
    """Submit export for human-in-loop review (does not download immediately)."""
    review, integrity = await _queue_review(
        db=db,
        user=user,
        kind="export",
        title=body.title,
        body_markdown=body.body_markdown,
        citations=body.citations or [],
        fmt=body.format or "docx",
        case_id=body.case_id,
    )
    return {
        "review_id": review.id,
        "status": review.status,
        "integrity_score": review.integrity_score,
        "unsupported_count": integrity.get("unsupported_count"),
        "send_ready": integrity.get("send_ready"),
        "message": "Submitted for review. A different user with editor access must approve before download (self-acknowledge only if integrity ≥ 0.7 and send_ready).",
    }


@router.post("/reviews")
async def submit_review(body: ReviewSubmitIn, user: CurrentUser, db: DbSession) -> dict:
    review, integrity = await _queue_review(
        db=db,
        user=user,
        kind=body.kind,
        title=body.title,
        body_markdown=body.body_markdown,
        citations=body.citations or [],
        fmt=body.format or "docx",
        case_id=body.case_id,
    )
    return {
        "id": review.id,
        "status": review.status,
        "integrity_score": review.integrity_score,
        "unsupported_count": integrity.get("unsupported_count"),
        "send_ready": integrity.get("send_ready"),
    }


@router.get("/reviews")
async def list_reviews(user: CurrentUser, db: DbSession, status_filter: str | None = None) -> list[dict]:
    from sqlalchemy import or_

    from app.services.case_access import accessible_case_ids

    my_cases = await accessible_case_ids(db, user.id)
    conds = [OutboundReview.user_id == user.id]
    if my_cases:
        conds.append(OutboundReview.case_id.in_(my_cases))
    q = select(OutboundReview).where(or_(*conds))
    if status_filter:
        q = q.where(OutboundReview.status == status_filter)
    rows = (await db.execute(q.order_by(OutboundReview.created_at.desc()).limit(50))).scalars().all()
    return [
        {
            "id": r.id,
            "kind": r.kind,
            "status": r.status,
            "case_id": r.case_id,
            "integrity_score": r.integrity_score,
            "reviewer_note": r.reviewer_note,
            "title": (r.payload or {}).get("title"),
            "submitted_by": (r.payload or {}).get("submitted_by"),
            "submitted_by_email": (r.payload or {}).get("submitted_by_email"),
            "is_mine": r.user_id == user.id,
            "send_ready": (r.payload or {}).get("send_ready"),
            "created_at": r.created_at,
            "updated_at": r.updated_at,
        }
        for r in rows
    ]


@router.post("/reviews/{review_id}/approve")
async def approve_review(
    review_id: UUID, body: ReviewDecisionIn, user: CurrentUser, db: DbSession
) -> dict:
    row = (
        await db.execute(select(OutboundReview).where(OutboundReview.id == review_id))
    ).scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="Review not found")
    if row.status != "pending":
        raise HTTPException(status_code=400, detail=f"Review is already {row.status}")

    score = float(row.integrity_score or 0)
    unsupported = int((row.payload or {}).get("unsupported_count") or 0)
    send_ready = bool((row.payload or {}).get("send_ready")) or (score >= 0.7 and unsupported == 0)
    is_submitter = row.user_id == user.id

    if row.case_id:
        await require_case_access(db, user.id, row.case_id, min_role="editor")
    elif not is_submitter:
        raise HTTPException(status_code=403, detail="Only case editors can review another user's export")

    if is_submitter:
        if body.override_integrity:
            raise HTTPException(
                status_code=400,
                detail="Submitter cannot override integrity. Share the matter with another editor to approve low-score exports.",
            )
        if not send_ready or score < 0.7 or unsupported > 0:
            raise HTTPException(
                status_code=400,
                detail="Self-acknowledge only allowed when integrity ≥ 0.7 and unsupported_count is 0. Otherwise a different reviewer must approve.",
            )
        mode = "self_acknowledge"
    else:
        if score < 0.7 and not body.override_integrity:
            raise HTTPException(
                status_code=400,
                detail="Integrity score below 0.7. Second reviewer may set override_integrity with a note.",
            )
        if score < 0.7 and body.override_integrity and not (body.note or "").strip():
            raise HTTPException(status_code=400, detail="Reviewer note required when overriding integrity.")
        mode = "second_reviewer"

    row.status = "approved"
    row.reviewer_note = body.note
    payload = dict(row.payload or {})
    payload["reviewed_by"] = str(user.id)
    payload["reviewed_by_email"] = user.email
    payload["review_mode"] = mode
    row.payload = payload
    await write_audit(
        db,
        user_id=user.id,
        action="review.approve",
        resource_type="outbound_review",
        resource_id=str(row.id),
        meta={"mode": mode, "override": body.override_integrity, "integrity_score": score},
    )
    await db.flush()
    return {"id": row.id, "status": row.status, "integrity_score": score, "mode": mode}


@router.post("/reviews/{review_id}/reject")
async def reject_review(
    review_id: UUID, body: ReviewDecisionIn, user: CurrentUser, db: DbSession
) -> dict:
    row = (
        await db.execute(select(OutboundReview).where(OutboundReview.id == review_id))
    ).scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="Review not found")
    if row.case_id:
        await require_case_access(db, user.id, row.case_id, min_role="editor")
    elif row.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not allowed")
    row.status = "rejected"
    row.reviewer_note = body.note
    await write_audit(
        db,
        user_id=user.id,
        action="review.reject",
        resource_type="outbound_review",
        resource_id=str(row.id),
    )
    await db.flush()
    return {"id": row.id, "status": row.status}


@router.get("/reviews/{review_id}/download")
async def download_approved_review(review_id: UUID, user: CurrentUser, db: DbSession) -> Response:
    row = (
        await db.execute(
            select(OutboundReview).where(OutboundReview.id == review_id, OutboundReview.user_id == user.id)
        )
    ).scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="Review not found")
    if row.status != "approved":
        raise HTTPException(status_code=400, detail="Review must be approved before download")
    payload = row.payload or {}

    if row.kind == "court_pack" and payload.get("storage_path"):
        from pathlib import Path

        from app.services.crypto_at_rest import decrypt_bytes

        path = Path(str(payload["storage_path"]))
        if not path.exists():
            raise HTTPException(status_code=404, detail="Court pack file missing")
        data = decrypt_bytes(path.read_bytes())
        filename = str(payload.get("filename") or path.name)
        media = "application/zip"
        fmt = "zip"
    else:
        fmt = (payload.get("format") or "docx").lower()
        data, media, filename = _build_export_bytes(
            title=payload.get("title") or "A.T.A. export",
            body_markdown=payload.get("body_markdown") or "",
            citations=payload.get("citations") or [],
            fmt=fmt,
            user_email=user.email,
            case_id=row.case_id,
        )
    await write_audit(
        db,
        user_id=user.id,
        action="export.download",
        resource_type="outbound_review",
        resource_id=str(row.id),
        meta={"format": fmt, "kind": row.kind},
    )
    await db.flush()
    return Response(
        content=data,
        media_type=media,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/citations/guard")
async def citation_guard(body: CiteCheckIn, user: CurrentUser, db: DbSession) -> dict:
    result = await link_claims_to_sources(body.answer, body.sources)
    score = float(result.get("integrity_score") or 0)
    result["confidence"] = "high" if score >= 0.85 else "medium" if score >= 0.55 else "low"
    result["send_ready"] = score >= 0.7 and int(result.get("unsupported_count") or 0) == 0
    await write_audit(
        db,
        user_id=user.id,
        action="citations.guard",
        resource_type="answer",
        meta={"score": score, "send_ready": result["send_ready"]},
    )
    await db.flush()
    return result


@router.post("/citations/verify")
async def verify_citations(body: CiteCheckIn, user: CurrentUser, db: DbSession) -> dict:
    result = await link_claims_to_sources(body.answer, body.sources)
    await write_audit(
        db,
        user_id=user.id,
        action="citations.verify",
        resource_type="answer",
        meta={"unsupported": result.get("unsupported_count"), "score": result.get("integrity_score")},
    )
    await db.flush()
    return result


@router.post("/voice-draft")
async def voice_draft(body: VoiceDraftIn, user: CurrentUser, db: DbSession) -> dict:
    from app.services import drafting as drafting_svc

    facts = body.transcript
    jurisdiction = body.jurisdiction
    if body.case_id:
        case = await require_case_access(db, user.id, body.case_id, min_role="viewer")
        jurisdiction = jurisdiction or case.jurisdiction
        facts = f"Dictated facts for case '{case.title}':\n{body.transcript}"
    try:
        draft = await drafting_svc.draft_document(
            body.template_id,
            facts=facts,
            jurisdiction=jurisdiction,
            language=body.language,
            extra_instructions="This was dictated by voice. Clean into a formal draft; keep the user's language.",
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    integrity = await link_claims_to_sources(
        draft.get("body_markdown") or "", draft.get("citations_used") or []
    )
    review = OutboundReview(
        user_id=user.id,
        case_id=body.case_id,
        kind="draft",
        payload={
            "title": draft.get("title") or "Voice draft",
            "body_markdown": draft.get("body_markdown") or "",
            "citations": draft.get("citations_used") or [],
            "format": "docx",
            "draft": draft,
        },
        status="pending",
        integrity_score=float(integrity.get("integrity_score") or 0),
    )
    db.add(review)
    await write_audit(
        db,
        user_id=user.id,
        action="voice.draft",
        resource_type="draft",
        meta={"template_id": body.template_id, "language": body.language, "review_id": str(review.id)},
    )
    await db.flush()
    return {**draft, "review_id": review.id, "review_status": "pending", "integrity": integrity}


@router.get("/audit")
async def list_audit(
    user: CurrentUser,
    db: DbSession,
    limit: int = Query(50, ge=1, le=200),
) -> list[dict]:
    rows = (
        await db.execute(
            select(AuditLog)
            .where(AuditLog.user_id == user.id)
            .order_by(AuditLog.created_at.desc())
            .limit(limit)
        )
    ).scalars().all()
    return [
        {
            "id": r.id,
            "action": r.action,
            "resource_type": r.resource_type,
            "resource_id": r.resource_id,
            "meta": r.meta,
            "created_at": r.created_at,
        }
        for r in rows
    ]


@router.get("/portals")
async def list_portals(user: CurrentUser, jurisdiction: str | None = None, kind: str | None = None) -> list[dict]:
    return portals_for(jurisdiction, kind=kind)


@router.get("/legal-aid")
async def legal_aid(user: CurrentUser, jurisdiction: str | None = None) -> dict:
    return legal_aid_bundle(jurisdiction)


@router.get("/cases/{case_id}/conversations")
async def case_conversations(case_id: UUID, user: CurrentUser, db: DbSession) -> list[dict]:
    await require_case_access(db, user.id, case_id, min_role="viewer")
    # Only the caller's own chats — do not leak other users' titles/IDs
    rows = (
        await db.execute(
            select(Conversation)
            .where(
                Conversation.case_id == case_id,
                Conversation.user_id == user.id,
                Conversation.deleted_at.is_(None),
            )
            .order_by(Conversation.updated_at.desc())
        )
    ).scalars().all()
    return [
        {
            "id": c.id,
            "title": c.title,
            "language": c.language,
            "updated_at": c.updated_at,
            "created_at": c.created_at,
        }
        for c in rows
    ]
