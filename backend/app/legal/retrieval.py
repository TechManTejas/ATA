from __future__ import annotations

import hashlib
import math
import re
from typing import Any, Optional

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.legal import LegalChunk, LegalDocument
from app.schemas.legal import LegalDocumentOut, LegalSearchHit, LegalSearchRequest, LegalSearchResponse


def stub_embed(text_value: str, dim: int = 384) -> list[float]:
    """Deterministic pseudo-embedding for local hybrid ranking without an API."""
    digest = hashlib.sha256(text_value.encode("utf-8")).digest()
    vals = []
    seed = digest
    while len(vals) < dim:
        for b in seed:
            vals.append((b / 255.0) * 2 - 1)
            if len(vals) >= dim:
                break
        seed = hashlib.sha256(seed).digest()
    # L2 normalize
    norm = math.sqrt(sum(v * v for v in vals)) or 1.0
    return [v / norm for v in vals]


def _cosine(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))


def _keyword_score(query: str, content: str) -> float:
    q_terms = set(re.findall(r"\w+", query.lower()))
    if not q_terms:
        return 0.0
    c_terms = set(re.findall(r"\w+", content.lower()))
    overlap = len(q_terms & c_terms)
    return overlap / max(len(q_terms), 1)


async def search_chunks_for_query(
    db: AsyncSession,
    query: str,
    *,
    jurisdiction: Optional[str] = None,
    limit: int = 5,
) -> list[dict[str, Any]]:
    req = LegalSearchRequest(query=query, jurisdiction=jurisdiction, limit=limit)
    resp = await hybrid_search(db, req)
    return [
        {
            "title": h.document.title,
            "source_url": h.document.source_url,
            "source_authority": h.document.source_authority,
            "jurisdiction": h.document.jurisdiction,
            "provision_ref": h.provision_ref,
            "snippet": h.snippet,
            "score": h.score,
            "document_id": str(h.document.id),
            "chunk_id": str(h.chunk_id),
        }
        for h in resp.hits
    ]


async def hybrid_search(db: AsyncSession, body: LegalSearchRequest) -> LegalSearchResponse:
    stmt = (
        select(LegalChunk, LegalDocument)
        .join(LegalDocument, LegalChunk.document_id == LegalDocument.id)
    )
    # Central Indian statutes apply nationwide — never exclude "India" when a state is named.
    if body.jurisdiction and body.jurisdiction.lower() not in {"india", "bharat"}:
        from sqlalchemy import or_

        stmt = stmt.where(
            or_(
                LegalDocument.jurisdiction.ilike(f"%{body.jurisdiction}%"),
                LegalDocument.jurisdiction.ilike("%India%"),
            )
        )
    elif body.jurisdiction:
        stmt = stmt.where(LegalDocument.jurisdiction.ilike("%India%"))
    if body.document_type:
        stmt = stmt.where(LegalDocument.document_type == body.document_type)
    if body.court:
        stmt = stmt.where(LegalDocument.source_authority.ilike(f"%{body.court}%"))

    result = await db.execute(stmt.limit(200))
    rows = result.all()
    if not rows:
        return LegalSearchResponse(
            query=body.query,
            hits=[],
            uncertainty=(
                "No legal documents are available in the corpus for this query. "
                "A.T.A. will not invent citations."
            ),
        )

    q_emb = stub_embed(body.query)
    scored: list[tuple[float, LegalChunk, LegalDocument]] = []
    for chunk, doc in rows:
        kw = _keyword_score(body.query, f"{doc.title} {chunk.content} {chunk.provision_ref or ''}")
        # Prefer stored embedding if present; else compute stub on the fly
        emb = list(chunk.embedding) if chunk.embedding is not None else stub_embed(chunk.content)
        sem = _cosine(q_emb, emb)
        score = 0.55 * kw + 0.45 * max(sem, 0)
        if kw > 0 or sem > 0.15:
            scored.append((score, chunk, doc))

    scored.sort(key=lambda x: x[0], reverse=True)
    hits: list[LegalSearchHit] = []
    for score, chunk, doc in scored[: body.limit]:
        hits.append(
            LegalSearchHit(
                document=LegalDocumentOut.model_validate(doc),
                chunk_id=chunk.id,
                provision_ref=chunk.provision_ref,
                snippet=chunk.content[:400],
                score=round(float(score), 4),
                is_retrieved_source=True,
            )
        )

    uncertainty = None
    if not hits:
        uncertainty = (
            "Retrieval returned no sufficiently relevant authoritative snippets. "
            "Do not treat generative text as a verified citation."
        )
    return LegalSearchResponse(query=body.query, hits=hits, uncertainty=uncertainty)
