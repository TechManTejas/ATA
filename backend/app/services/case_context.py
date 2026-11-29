from __future__ import annotations

from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.models.case import Case
from app.services.case_access import filter_documents_async, get_access_grant
from app.services.crypto_at_rest import plain_document_text


async def load_case_context(db, user_id: UUID, case_id: UUID | None) -> dict[str, Any] | None:
    if not case_id:
        return None
    grant = await get_access_grant(db, user_id, case_id)
    if not grant:
        return None
    case = (
        await db.execute(
            select(Case)
            .where(Case.id == case_id, Case.deleted_at.is_(None))
            .options(
                selectinload(Case.documents),
                selectinload(Case.parties),
                selectinload(Case.issues),
                selectinload(Case.exhibits),
                selectinload(Case.timeline_events),
            )
        )
    ).scalar_one_or_none()
    if not case:
        return None

    docs = await filter_documents_async(db, case_id, list(case.documents or []), grant)

    doc_blocks: list[str] = []
    provisions: list[str] = []
    articles: list[str] = []
    for d in docs:
        analysis = d.analysis or {}
        summary = analysis.get("summary") or ""
        plain = plain_document_text(d)
        excerpt = plain[:2500]
        for p in analysis.get("provisions") or []:
            ref = p.get("ref") if isinstance(p, dict) else str(p)
            if ref:
                provisions.append(str(ref))
        for a in analysis.get("articles") or []:
            ref = a.get("ref") if isinstance(a, dict) else str(a)
            if ref:
                articles.append(str(ref))
        doc_blocks.append(
            f"### File: {d.filename} ({d.doc_kind or 'evidence'})\n"
            f"Summary: {summary}\n"
            f"Excerpt:\n{excerpt}"
        )

    parties = [f"{p.name} ({p.role})" for p in (case.parties or [])]
    issues = [f"{i.title} [{i.status}]" for i in (case.issues or [])]
    exhibits = [f"{x.exhibit_no}: {x.label}" for x in (case.exhibits or [])]
    timeline = [f"{e.event_date or '?'}: {e.title}" for e in (case.timeline_events or [])]

    return {
        "case_id": str(case.id),
        "title": case.title,
        "jurisdiction": case.jurisdiction,
        "summary": case.summary,
        "strategy": case.strategy,
        "data_region": case.data_region or "IN",
        "my_role": grant.role,
        "folder_scope": str(grant.folder_id) if grant.folder_id else None,
        "parties": parties,
        "issues": issues,
        "exhibits": exhibits,
        "timeline": timeline,
        "provisions": list(dict.fromkeys(provisions))[:25],
        "articles": list(dict.fromkeys(articles))[:15],
        "documents_brief": "\n\n".join(doc_blocks)[:12000],
        "document_count": len(docs),
    }


def format_case_prompt_block(ctx: dict[str, Any]) -> str:
    provisions = ", ".join(ctx.get("provisions") or []) or "none extracted yet"
    articles = ", ".join(ctx.get("articles") or []) or "none extracted yet"
    parties = "; ".join(ctx.get("parties") or []) or "n/a"
    issues = "; ".join(ctx.get("issues") or []) or "n/a"
    exhibits = "; ".join(ctx.get("exhibits") or []) or "n/a"
    timeline = "; ".join(ctx.get("timeline") or []) or "n/a"
    scope = ctx.get("folder_scope") or "whole matter"
    return (
        f"ACTIVE CASE: {ctx.get('title')} (id={ctx.get('case_id')})\n"
        f"Access role: {ctx.get('my_role') or 'viewer'} · folder scope: {scope}\n"
        f"Data region: {ctx.get('data_region') or 'IN'}\n"
        f"Jurisdiction: {ctx.get('jurisdiction') or 'unspecified'}\n"
        f"Case summary: {ctx.get('summary') or 'n/a'}\n"
        f"Strategy: {ctx.get('strategy') or 'n/a'}\n"
        f"Parties: {parties}\n"
        f"Issues: {issues}\n"
        f"Exhibit binder: {exhibits}\n"
        f"Evidence timeline: {timeline}\n"
        f"Suggested provisions from uploads: {provisions}\n"
        f"Suggested articles from uploads: {articles}\n"
        f"Documents ({ctx.get('document_count') or 0}):\n{ctx.get('documents_brief') or '(none yet)'}\n"
        "Use these materials when answering. Prefer citing provisions/articles found in the uploads. "
        "If the user asks about the case, ground the answer in the uploaded evidence and exhibits. "
        "Still do not invent section numbers."
    )
