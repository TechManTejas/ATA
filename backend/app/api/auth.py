from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession
from app.core.security import (
    create_access_token,
    create_refresh_token,
    hash_password,
    safe_decode,
    verify_password,
)
from app.models.audit import AuditLog
from app.models.user import User
from app.schemas.auth import (
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
    UserOut,
    UserUpdate,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(body: RegisterRequest, db: DbSession) -> TokenResponse:
    existing = await db.execute(select(User).where(User.email == body.email.lower()))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")
    if not body.privacy_notice_accepted:
        raise HTTPException(status_code=400, detail="Privacy notice must be accepted")

    user = User(
        email=body.email.lower(),
        hashed_password=hash_password(body.password),
        full_name=body.full_name,
        preferred_language=body.preferred_language,
        role=body.role,
        privacy_notice_accepted_at=datetime.now(timezone.utc),
    )
    db.add(user)
    await db.flush()
    db.add(AuditLog(user_id=user.id, action="user.register", resource_type="user", resource_id=str(user.id)))
    return TokenResponse(
        access_token=create_access_token(str(user.id), user.role.value),
        refresh_token=create_refresh_token(str(user.id)),
    )


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, db: DbSession) -> TokenResponse:
    result = await db.execute(
        select(User).where(User.email == body.email.lower(), User.deleted_at.is_(None))
    )
    user = result.scalar_one_or_none()
    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    db.add(AuditLog(user_id=user.id, action="user.login", resource_type="user", resource_id=str(user.id)))
    return TokenResponse(
        access_token=create_access_token(str(user.id), user.role.value),
        refresh_token=create_refresh_token(str(user.id)),
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh(body: RefreshRequest, db: DbSession) -> TokenResponse:
    payload = safe_decode(body.refresh_token)
    if not payload or payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    from uuid import UUID

    result = await db.execute(select(User).where(User.id == UUID(payload["sub"]), User.deleted_at.is_(None)))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return TokenResponse(
        access_token=create_access_token(str(user.id), user.role.value),
        refresh_token=create_refresh_token(str(user.id)),
    )


@router.get("/me", response_model=UserOut)
async def me(user: CurrentUser) -> User:
    return user


@router.patch("/me", response_model=UserOut)
async def update_me(body: UserUpdate, user: CurrentUser, db: DbSession) -> User:
    data = body.model_dump(exclude_unset=True)
    prev_train = user.training_consent
    for k, v in data.items():
        setattr(user, k, v)
    if "training_consent" in data and data["training_consent"] != prev_train:
        db.add(
            AuditLog(
                user_id=user.id,
                action="privacy.training_consent",
                resource_type="user",
                resource_id=str(user.id),
                meta={"training_consent": bool(data["training_consent"])},
            )
        )
    await db.flush()
    return user


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_me(user: CurrentUser, db: DbSession) -> None:
    """Hard-delete user data on request (privacy)."""
    from sqlalchemy import delete
    from app.models.conversation import Conversation, Message
    from app.models.learning import LearningProgress, QuizAttempt
    from app.models.case import Case
    from app.models.research import ResearchNote, UploadedDocument
    from app.models.voice import VoiceSession

    conv_ids = (
        await db.execute(select(Conversation.id).where(Conversation.user_id == user.id))
    ).scalars().all()
    if conv_ids:
        await db.execute(delete(Message).where(Message.conversation_id.in_(conv_ids)))
        await db.execute(delete(Conversation).where(Conversation.user_id == user.id))
    await db.execute(delete(LearningProgress).where(LearningProgress.user_id == user.id))
    await db.execute(delete(QuizAttempt).where(QuizAttempt.user_id == user.id))
    await db.execute(delete(ResearchNote).where(ResearchNote.user_id == user.id))
    await db.execute(delete(UploadedDocument).where(UploadedDocument.user_id == user.id))
    await db.execute(delete(Case).where(Case.user_id == user.id))
    await db.execute(delete(VoiceSession).where(VoiceSession.user_id == user.id))
    db.add(AuditLog(user_id=user.id, action="user.delete", resource_type="user", resource_id=str(user.id)))
    await db.delete(user)
