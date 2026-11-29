from fastapi import APIRouter

from app.core.config import get_settings
from app.core.redis import get_redis
from app.database.session import engine
from app.schemas.common import HealthResponse, SUPPORTED_LANGUAGES
from app.services.crypto_at_rest import encryption_enabled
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
    # Only treat as missing when no provider key is configured at all
    llm_missing = (
        []
        if settings.has_llm_provider
        else ["GEMINI_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY"]
    )
    return HealthResponse(
        status=status,
        app=settings.app_name,
        environment=settings.environment,
        llm_provider_configured=settings.has_llm_provider,
        missing_llm_keys=llm_missing,
        llm_message=(
            None
            if settings.has_llm_provider
            else "API key is not there — add an API key to move forward"
        ),
        database=db_status,
        redis=redis_status,
        data_region=settings.data_residency_region or "IN",
        encryption_at_rest=encryption_enabled(),
    )


@router.get("/languages")
async def languages() -> list[dict]:
    return SUPPORTED_LANGUAGES


@router.get("/trust")
async def trust_status() -> dict:
    settings = get_settings()
    return {
        "data_region": settings.data_residency_region or "IN",
        "encryption_at_rest": encryption_enabled(),
        "default_training_consent": False,
        "human_in_loop_exports": True,
        "note": "Client data stays in the configured residency region. Uploads are encrypted at rest when ATA_DATA_ENCRYPTION_KEY is set. Provider training is off unless the user opts in.",
    }
