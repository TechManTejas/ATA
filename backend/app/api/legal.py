from fastapi import APIRouter, Depends

from app.api.deps import CurrentUser, DbSession, enforce_rate_limit
from app.schemas.legal import LegalSearchRequest, LegalSearchResponse
from app.legal.retrieval import hybrid_search

router = APIRouter(prefix="/legal", tags=["legal"])


@router.post("/search", response_model=LegalSearchResponse)
async def search_legal(
    body: LegalSearchRequest,
    user: CurrentUser,
    db: DbSession,
    _: None = Depends(enforce_rate_limit),
) -> LegalSearchResponse:
    return await hybrid_search(db, body)
