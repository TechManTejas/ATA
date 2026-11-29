"""Lightweight matter-wide retrieval over uploaded document text."""

from __future__ import annotations

import re
from typing import Any
from uuid import UUID

from sqlalchemy import select

from app.legal.embeddings import embed_text as stub_embed
from app.models.research import UploadedDocument
from app.services.case_access import AccessGrant, filter_documents_async
from app.services.crypto_at_rest import plain_document_text


def _chunk_text(text: str, size: int = 900, overlap: int = 120) -> list[str]:
    text = re.sub(r"\s+", " ", text or "").strip()
    if not text:
        return []
    chunks: list[str] = []
    i = 0
    while i < len(text):
        chunks.append(text[i : i + size])
        i += max(1, size - overlap)
    return chunks[:80]


def _cosine(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = sum(x * x for x in a) ** 0.5
    nb = sum(y * y for y in b) ** 0.5
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)


async def retrieve_matter_chunks(
    db,
    *,
    case_id: UUID,
    question: str,
    grant: AccessGrant | None = None,
    owner_user_id: UUID | None = None,
    top_k: int = 8,
) -> list[dict[str, Any]]:
    q = select(UploadedDocument).where(UploadedDocument.case_id == case_id)
    if owner_user_id:
        # Prefer all case docs (shared access already gated); owner filter optional
        pass
    docs = (await db.execute(q.order_by(UploadedDocument.created_at.desc()))).scalars().all()
    docs = await filter_documents_async(db, case_id, list(docs), grant)
    q_emb = stub_embed(question)
    scored: list[dict[str, Any]] = []
    for d in docs:
        plain = plain_document_text(d)
        for idx, chunk in enumerate(_chunk_text(plain)):
            emb = stub_embed(chunk)
            score = _cosine(q_emb, emb)
            # Keyword boost
            tokens = [t for t in re.findall(r"[a-zA-Z0-9]{4,}", question.lower()) if t]
            hits = sum(1 for t in tokens if t in chunk.lower())
            score += 0.03 * hits
            scored.append(
                {
                    "document_id": str(d.id),
                    "filename": d.filename,
                    "chunk_index": idx,
                    "text": chunk,
                    "score": round(score, 4),
                }
            )
    scored.sort(key=lambda x: x["score"], reverse=True)
    return scored[:top_k]


def format_rag_block(chunks: list[dict[str, Any]]) -> str:
    lines = []
    for i, c in enumerate(chunks, 1):
        lines.append(f"[{i}] {c['filename']} (chunk {c['chunk_index']}, score={c['score']})\n{c['text']}")
    return "\n\n".join(lines)
