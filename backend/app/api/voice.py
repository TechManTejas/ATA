from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm.attributes import flag_modified

from app.api.deps import CurrentUser, DbSession
from app.models.voice import VoiceSession
from app.schemas.voice import VoiceConfirm, VoiceSessionCreate, VoiceSessionOut, VoiceTransition
from app.speech.state_machine import apply_transition

router = APIRouter(prefix="/voice", tags=["voice"])


def _to_out(session: VoiceSession) -> VoiceSessionOut:
    return VoiceSessionOut(
        id=session.id,
        conversation_id=session.conversation_id,
        state=session.state,
        language=session.language,
        transcript=session.transcript,
        confirmed_transcript=session.confirmed_transcript,
        consent_given=bool(session.consent_given),
        meta=dict(session.meta or {}),
        created_at=session.created_at or datetime.now(timezone.utc),
        updated_at=session.updated_at or datetime.now(timezone.utc),
    )


@router.post("/sessions", response_model=VoiceSessionOut, status_code=status.HTTP_201_CREATED)
async def create_session(body: VoiceSessionCreate, user: CurrentUser, db: DbSession) -> VoiceSessionOut:
    if not body.consent_given and not user.voice_consent:
        raise HTTPException(status_code=400, detail="Voice recording consent is required")
    session = VoiceSession(
        user_id=user.id,
        conversation_id=body.conversation_id,
        language=body.language,
        consent_given=True,
        state="IDLE",
        meta={},
    )
    if body.consent_given:
        user.voice_consent = True
    db.add(session)
    await db.flush()
    await db.refresh(session)
    return _to_out(session)


@router.get("/sessions/{session_id}", response_model=VoiceSessionOut)
async def get_session(session_id: UUID, user: CurrentUser, db: DbSession) -> VoiceSessionOut:
    session = await _owned(db, user.id, session_id)
    return _to_out(session)


@router.post("/sessions/{session_id}/transition", response_model=VoiceSessionOut)
async def transition(
    session_id: UUID, body: VoiceTransition, user: CurrentUser, db: DbSession
) -> VoiceSessionOut:
    session = await _owned(db, user.id, session_id)
    try:
        apply_transition(session, body.event, transcript=body.transcript, error=body.error)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    # Ensure JSONB mutation is detected
    flag_modified(session, "meta")
    session.updated_at = datetime.now(timezone.utc)
    await db.flush()
    await db.refresh(session)
    return _to_out(session)


@router.post("/sessions/{session_id}/confirm", response_model=VoiceSessionOut)
async def confirm_transcript(
    session_id: UUID, body: VoiceConfirm, user: CurrentUser, db: DbSession
) -> VoiceSessionOut:
    session = await _owned(db, user.id, session_id)
    if session.state != "AWAITING_CONFIRMATION":
        raise HTTPException(status_code=400, detail="Session is not awaiting confirmation")
    session.confirmed_transcript = body.confirmed_transcript.strip()
    session.transcript = session.confirmed_transcript
    apply_transition(session, "confirm")
    flag_modified(session, "meta")
    session.updated_at = datetime.now(timezone.utc)
    await db.flush()
    await db.refresh(session)
    return _to_out(session)


async def _owned(db: DbSession, user_id: UUID, session_id: UUID) -> VoiceSession:
    result = await db.execute(
        select(VoiceSession).where(VoiceSession.id == session_id, VoiceSession.user_id == user_id)
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Voice session not found")
    return session
