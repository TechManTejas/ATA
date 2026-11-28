"""Case ownership + vault share ACL."""

from __future__ import annotations

from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import or_, select
from sqlalchemy.orm import selectinload

from app.models.case import Case
from app.models.matter import CaseShare

ROLE_RANK = {"viewer": 1, "editor": 2, "owner": 3}


async def case_role(db, user_id: UUID, case_id: UUID) -> str | None:
    case = (
        await db.execute(select(Case).where(Case.id == case_id, Case.deleted_at.is_(None)))
    ).scalar_one_or_none()
    if not case:
        return None
    if case.user_id == user_id:
        return "owner"
    share = (
        await db.execute(
            select(CaseShare).where(CaseShare.case_id == case_id, CaseShare.grantee_user_id == user_id)
        )
    ).scalar_one_or_none()
    return share.role if share else None


def _rank(role: str | None) -> int:
    return ROLE_RANK.get(role or "", 0)


async def require_case_access(
    db,
    user_id: UUID,
    case_id: UUID,
    *,
    min_role: str = "viewer",
    with_docs: bool = False,
) -> Case:
    q = select(Case).where(Case.id == case_id, Case.deleted_at.is_(None))
    if with_docs:
        q = q.options(
            selectinload(Case.documents),
            selectinload(Case.folders),
            selectinload(Case.parties),
            selectinload(Case.issues),
            selectinload(Case.exhibits),
            selectinload(Case.timeline_events),
            selectinload(Case.shares),
        )
    case = (await db.execute(q)).scalar_one_or_none()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    role = "owner" if case.user_id == user_id else None
    if role is None:
        share = (
            await db.execute(
                select(CaseShare).where(CaseShare.case_id == case_id, CaseShare.grantee_user_id == user_id)
            )
        ).scalar_one_or_none()
        role = share.role if share else None
    if _rank(role) < _rank(min_role):
        raise HTTPException(status_code=404, detail="Case not found")
    return case


async def accessible_case_ids(db, user_id: UUID) -> list[UUID]:
    owned = (await db.execute(select(Case.id).where(Case.user_id == user_id, Case.deleted_at.is_(None)))).scalars().all()
    shared = (
        await db.execute(select(CaseShare.case_id).where(CaseShare.grantee_user_id == user_id))
    ).scalars().all()
    return list({*owned, *shared})
