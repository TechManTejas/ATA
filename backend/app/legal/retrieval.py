from __future__ import annotations

import re
from typing import Any, Optional

from sqlalchemy import or_, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.legal.embeddings import embed_text, stub_embed
from app.models.legal import LegalChunk, LegalDocument
from app.schemas.legal import LegalDocumentOut, LegalSearchHit, LegalSearchRequest, LegalSearchResponse

# Back-compat for older imports
__all__ = ["stub_embed", "embed_text", "hybrid_search", "search_chunks_for_query"]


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


async def _pgvector_candidates(
    db: AsyncSession,
    q_emb: list[float],
    body: LegalSearchRequest,
    limit: int = 40,
) -> list[tuple[LegalChunk, LegalDocument, float]]:
    """Try DB-side pgvector distance; fall back to empty on any SQL error."""
    try:
        emb_literal = "[" + ",".join(f"{x:.8f}" for x in q_emb) + "]"
        filters = ["1=1"]
        params: dict[str, Any] = {"emb": emb_literal, "lim": limit}
        if body.jurisdiction and body.jurisdiction.lower() not in {"india", "bharat"}:
            filters.append("(d.jurisdiction ILIKE :j OR d.jurisdiction ILIKE '%India%')")
            params["j"] = f"%{body.jurisdiction}%"
        elif body.jurisdiction:
            filters.append("d.jurisdiction ILIKE '%India%'")
        if body.document_type:
            filters.append("d.document_type = :dtype")
            params["dtype"] = body.document_type
        if body.court:
            filters.append("d.source_authority ILIKE :court")
            params["court"] = f"%{body.court}%"
        where = " AND ".join(filters)
        sql = text(
            f"""
            SELECT c.id
            FROM legal_chunks c
            JOIN legal_documents d ON d.id = c.document_id
            WHERE c.embedding IS NOT NULL AND {where}
            ORDER BY c.embedding <=> CAST(:emb AS vector)
            LIMIT :lim
            """
        )
        result = await db.execute(sql, params)
        ids = [row[0] for row in result.all()]
        if not ids:
            return []
        stmt = (
            select(LegalChunk, LegalDocument)
            .join(LegalDocument, LegalChunk.document_id == LegalDocument.id)
            .where(LegalChunk.id.in_(ids))
        )
        rows = (await db.execute(stmt)).all()
        by_id = {str(c.id): (c, d) for c, d in rows}
        out: list[tuple[LegalChunk, LegalDocument, float]] = []
        for i, cid in enumerate(ids):
            pair = by_id.get(str(cid))
            if not pair:
                continue
            # rank score from position
            out.append((pair[0], pair[1], 1.0 - (i / max(len(ids), 1))))
        return out
    except Exception:
        return []


async def hybrid_search(db: AsyncSession, body: LegalSearchRequest) -> LegalSearchResponse:
    q_emb = embed_text(body.query)

    vector_hits = await _pgvector_candidates(db, q_emb, body, limit=max(body.limit * 8, 40))

    stmt = (
        select(LegalChunk, LegalDocument)
        .join(LegalDocument, LegalChunk.document_id == LegalDocument.id)
    )
    if body.jurisdiction and body.jurisdiction.lower() not in {"india", "bharat"}:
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

    # Keyword prefilter via ILIKE when query has tokens
    terms = [t for t in re.findall(r"\w+", body.query.lower()) if len(t) > 2][:6]
    if terms:
        kw_clause = or_(
            *[LegalChunk.content.ilike(f"%{t}%") for t in terms],
            *[LegalChunk.provision_ref.ilike(f"%{t}%") for t in terms],
            *[LegalDocument.title.ilike(f"%{t}%") for t in terms],
        )
        kw_result = await db.execute(stmt.where(kw_clause).limit(120))
        kw_rows = kw_result.all()
    else:
        kw_rows = []

    broad = (await db.execute(stmt.limit(200))).all() if not vector_hits and not kw_rows else []

    scored: dict[str, tuple[float, LegalChunk, LegalDocument]] = {}

    def consider(chunk: LegalChunk, doc: LegalDocument, bonus: float = 0.0) -> None:
        blob = f"{doc.title} {chunk.content} {chunk.provision_ref or ''} {chunk.search_tsv or ''}"
        kw = _keyword_score(body.query, blob)
        emb = list(chunk.embedding) if chunk.embedding is not None else embed_text(chunk.content)
        sem = _cosine(q_emb, emb)
        score = 0.50 * kw + 0.45 * max(sem, 0) + bonus
        if kw > 0 or sem > 0.12 or bonus > 0:
            prev = scored.get(str(chunk.id))
            if not prev or score > prev[0]:
                scored[str(chunk.id)] = (score, chunk, doc)

    for chunk, doc, bonus in vector_hits:
        consider(chunk, doc, bonus=0.08 * bonus)
    for chunk, doc in kw_rows:
        consider(chunk, doc)
    for chunk, doc in broad:
        consider(chunk, doc)

    if not scored:
        return LegalSearchResponse(
            query=body.query,
            hits=[],
            uncertainty=(
                "No legal documents are available in the corpus for this query. "
                "A.T.A. will not invent citations."
            ),
        )

    ranked = sorted(scored.values(), key=lambda x: x[0], reverse=True)
    hits: list[LegalSearchHit] = []
    for score, chunk, doc in ranked[: body.limit]:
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
