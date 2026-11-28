from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app.api.deps import CurrentUser, DbSession, enforce_rate_limit
from app.models.conversation import Conversation, Message, MessageRole
from app.schemas.conversation import (
    ConversationCreate,
    ConversationDetail,
    ConversationOut,
    MessageCreate,
    MessageOut,
    PaginatedConversations,
)
from app.services.agent_runner import run_assistant_turn

router = APIRouter(prefix="/conversations", tags=["conversations"])


@router.get("", response_model=PaginatedConversations)
async def list_conversations(
    user: CurrentUser,
    db: DbSession,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    mode: str | None = None,
) -> PaginatedConversations:
    filters = [Conversation.user_id == user.id, Conversation.deleted_at.is_(None)]
    if mode:
        filters.append(Conversation.mode == mode)
    total = await db.scalar(select(func.count()).select_from(Conversation).where(*filters)) or 0
    result = await db.execute(
        select(Conversation)
        .where(*filters)
        .order_by(Conversation.updated_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = result.scalars().all()
    return PaginatedConversations(items=items, total=total, page=page, page_size=page_size)


@router.post("", response_model=ConversationOut, status_code=status.HTTP_201_CREATED)
async def create_conversation(
    body: ConversationCreate, user: CurrentUser, db: DbSession
) -> Conversation:
    title = body.title or {
        "citizen": "Citizen legal help",
        "student": "Learning session",
        "professional": "Research session",
    }.get(body.mode.value, "New conversation")
    case_id = body.case_id
    jurisdiction = None
    meta: dict = {}
    if case_id:
        from app.models.case import Case

        case = (
            await db.execute(
                select(Case).where(Case.id == case_id, Case.user_id == user.id, Case.deleted_at.is_(None))
            )
        ).scalar_one_or_none()
        if not case:
            raise HTTPException(status_code=404, detail="Case not found")
        jurisdiction = case.jurisdiction
        meta = {"case_id": str(case.id), "case_title": case.title}
        if not body.title:
            title = f"Case: {case.title}"[:300]
    conv = Conversation(
        user_id=user.id,
        mode=body.mode,
        title=title,
        language=body.language or user.preferred_language,
        case_id=case_id,
        jurisdiction=jurisdiction,
        meta=meta,
    )
    db.add(conv)
    await db.flush()
    return conv


@router.get("/{conversation_id}", response_model=ConversationDetail)
async def get_conversation(
    conversation_id: UUID, user: CurrentUser, db: DbSession
) -> Conversation:
    conv = await _get_owned(db, user.id, conversation_id)
    return conv


@router.delete("/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_conversation(conversation_id: UUID, user: CurrentUser, db: DbSession) -> None:
    from datetime import datetime, timezone

    conv = await _get_owned(db, user.id, conversation_id)
    conv.deleted_at = datetime.now(timezone.utc)


@router.post("/{conversation_id}/messages", response_model=MessageOut)
async def send_message(
    conversation_id: UUID,
    body: MessageCreate,
    user: CurrentUser,
    db: DbSession,
) -> Message:
    await enforce_rate_limit(user)
    conv = await _get_owned(db, user.id, conversation_id)
    user_msg = Message(
        conversation_id=conv.id,
        role=MessageRole.user,
        content=body.content.strip(),
        language=body.language or conv.language,
    )
    db.add(user_msg)
    await db.flush()

    assistant = await run_assistant_turn(db, conv, user_msg, user)
    db.add(assistant)
    from app.services.audit import write_audit
    from app.services.citation_integrity import extract_claim_anchors, link_claims_to_sources

    anchors = extract_claim_anchors(assistant.content or "")
    sources = [c for c in (assistant.citations or []) if isinstance(c, dict)]
    integrity = await link_claims_to_sources(assistant.content or "", sources)
    score = float(integrity.get("integrity_score") or 0)
    confidence = "high" if score >= 0.85 else "medium" if score >= 0.55 else "low"
    structured = dict(assistant.structured or {})
    structured["claim_anchors"] = anchors
    structured["integrity"] = integrity
    structured["confidence"] = confidence
    structured["citation_integrity"] = {
        "anchors": anchors,
        "source_count": len(sources),
        "integrity_score": score,
        "unsupported_count": integrity.get("unsupported_count"),
        "confidence": confidence,
    }
    assistant.structured = structured
    await write_audit(
        db,
        user_id=user.id,
        action="chat.message",
        resource_type="conversation",
        resource_id=str(conv.id),
        meta={
            "case_id": str(conv.case_id) if conv.case_id else None,
            "anchors": anchors[:12],
            "integrity_score": score,
            "confidence": confidence,
            "sources": [
                {"title": c.get("title"), "source_url": c.get("source_url")}
                for c in sources[:8]
            ],
        },
    )
    await db.flush()
    if not conv.title or conv.title.strip() in DEFAULT_TITLES:
        first = " ".join(body.content.split())
        conv.title = first[:60] + ("…" if len(first) > 60 else "")
    conv.updated_at = datetime.now(timezone.utc)
    return assistant


DEFAULT_TITLES = {"A.T.A. conversation", "New conversation", "New chat", "Untitled"}


async def _get_owned(db: DbSession, user_id: UUID, conversation_id: UUID) -> Conversation:
    result = await db.execute(
        select(Conversation)
        .options(selectinload(Conversation.messages))
        .where(
            Conversation.id == conversation_id,
            Conversation.user_id == user_id,
            Conversation.deleted_at.is_(None),
        )
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return conv
