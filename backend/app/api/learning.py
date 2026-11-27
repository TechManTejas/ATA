from uuid import UUID

from fastapi import APIRouter, status
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession
from app.models.learning import LearningProgress, QuizAttempt
from app.services.learning import generate_quiz, update_progress_for_topic
from pydantic import BaseModel, Field

router = APIRouter(prefix="/learning", tags=["learning"])


class ProgressOut(BaseModel):
    id: UUID
    topic: str
    level: str
    progress_pct: float
    concepts_mastered: list

    model_config = {"from_attributes": True}


class QuizRequest(BaseModel):
    topic: str = Field(min_length=1, max_length=200)
    level: str = "beginner"
    count: int = Field(default=5, ge=1, le=10)


class QuizSubmit(BaseModel):
    topic: str
    questions: list
    answers: list
    level: str = "beginner"


@router.get("/progress", response_model=list[ProgressOut])
async def list_progress(user: CurrentUser, db: DbSession) -> list[LearningProgress]:
    result = await db.execute(select(LearningProgress).where(LearningProgress.user_id == user.id))
    return list(result.scalars().all())


@router.post("/quiz")
async def create_quiz(body: QuizRequest, user: CurrentUser) -> dict:
    return await generate_quiz(body.topic, body.level, body.count)


@router.post("/quiz/submit")
async def submit_quiz(body: QuizSubmit, user: CurrentUser, db: DbSession) -> dict:
    score = 0
    for q, a in zip(body.questions, body.answers):
        if str(q.get("answer")).strip().lower() == str(a).strip().lower():
            score += 1
    attempt = QuizAttempt(
        user_id=user.id,
        topic=body.topic,
        questions=body.questions,
        answers=body.answers,
        score=score,
        total=len(body.questions),
    )
    db.add(attempt)
    progress = await update_progress_for_topic(db, user.id, body.topic, body.level, score, len(body.questions))
    await db.flush()
    return {
        "score": score,
        "total": len(body.questions),
        "progress": ProgressOut.model_validate(progress).model_dump(),
    }
