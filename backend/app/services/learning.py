from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.learning import LearningProgress
from app.services.llm import get_llm


async def generate_quiz(topic: str, level: str, count: int) -> dict:
    llm = get_llm()
    # Stub-friendly structured quiz
    base = [
        {
            "id": i + 1,
            "question": f"({level}) Regarding {topic}: which statement is most accurate for item {i + 1}?",
            "options": [
                "A primary statute provision should be verified on India Code",
                "Case law always overrides the Constitution",
                "Citations may be invented if sources are unavailable",
                "State rules never matter for central statutes",
            ],
            "answer": "A primary statute provision should be verified on India Code",
            "explanation": "Always verify provisions against authoritative primary sources.",
        }
        for i in range(count)
    ]
    # Attempt enrichment only when LLM configured; stub path keeps base quiz
    try:
        from app.core.config import get_settings

        if get_settings().has_llm_provider:
            text = await llm.complete(
                [
                    {
                        "role": "system",
                        "content": "Return a short study tip only; quiz JSON is already prepared.",
                    },
                    {"role": "user", "content": f"Study tip for {topic} at {level} level"},
                ],
                mode="student",
            )
            return {"topic": topic, "level": level, "questions": base, "study_tip": text}
    except Exception:
        pass
    return {
        "topic": topic,
        "level": level,
        "questions": base,
        "study_tip": f"Verify every claim about {topic} against India Code and official court websites.",
    }


async def update_progress_for_topic(
    db: AsyncSession,
    user_id: UUID,
    topic: str,
    level: str,
    score: int,
    total: int,
) -> LearningProgress:
    result = await db.execute(
        select(LearningProgress).where(LearningProgress.user_id == user_id, LearningProgress.topic == topic)
    )
    progress = result.scalar_one_or_none()
    pct = (score / total * 100.0) if total else 0.0
    if not progress:
        progress = LearningProgress(
            user_id=user_id,
            topic=topic,
            level=level,
            progress_pct=pct,
            concepts_mastered=[topic] if pct >= 70 else [],
        )
        db.add(progress)
    else:
        progress.level = level
        progress.progress_pct = min(100.0, max(progress.progress_pct, pct))
        mastered = list(progress.concepts_mastered or [])
        if pct >= 70 and topic not in mastered:
            mastered.append(topic)
        progress.concepts_mastered = mastered
    await db.flush()
    return progress
