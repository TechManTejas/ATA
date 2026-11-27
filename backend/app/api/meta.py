from fastapi import APIRouter

from app.core.config import get_settings
from app.core.redis import get_redis
from app.database.session import engine
from app.schemas.common import HealthResponse, SUPPORTED_LANGUAGES
from sqlalchemy import text

router = APIRouter(tags=["meta"])


@router.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    settings = get_settings()
    db_status = "ok"
    redis_status = "ok"
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
    except Exception:
        db_status = "unavailable"
    try:
        r = await get_redis()
        pong = await r.ping()
        if not pong:
            redis_status = "unavailable"
    except Exception:
        redis_status = "unavailable"

    status = "ok" if db_status == "ok" else "degraded"
    return HealthResponse(
        status=status,
        app=settings.app_name,
        environment=settings.environment,
        llm_provider_configured=settings.has_llm_provider,
        database=db_status,
        redis=redis_status,
    )


@router.get("/languages")
async def languages() -> list[dict]:
    return SUPPORTED_LANGUAGES
