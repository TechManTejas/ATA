from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any, Optional

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.legal_extra import StatuteMapEntry

_CODE_MAP_PATH = Path(__file__).resolve().parents[1] / "data" / "statutes" / "code_map.json"


def _norm(ref: str) -> str:
    return re.sub(r"\s+", " ", (ref or "").strip())


@lru_cache(maxsize=1)
def _json_entries() -> tuple[dict[str, Any], ...]:
    if not _CODE_MAP_PATH.exists():
        return ()
    raw = json.loads(_CODE_MAP_PATH.read_text(encoding="utf-8"))
    return tuple(raw if isinstance(raw, list) else [])


def resolve_ref_sync(ref: str) -> list[dict[str, Any]]:
    """Sync lookup against seeded JSON (used by citation integrity without a DB session)."""
    q = _norm(ref).lower()
    if not q:
        return []
    hits: list[dict[str, Any]] = []
    for e in _json_entries():
        old = str(e.get("old_ref") or "").lower()
        new = str(e.get("new_ref") or "").lower()
        if q in old or q in new or old in q or new in q:
            hits.append(
                {
                    "old_ref": e.get("old_ref"),
                    "new_ref": e.get("new_ref"),
                    "act_pair": e.get("act_pair"),
                    "notes": e.get("notes"),
                    "source_url": e.get("source_url"),
                    "chip": f"was {e.get('old_ref')} → {e.get('new_ref')}",
                }
            )
    return hits[:8]


async def lookup_code_map(db: AsyncSession, ref: str | None = None) -> list[dict[str, Any]]:
    stmt = select(StatuteMapEntry)
    if ref:
        q = _norm(ref)
        stmt = stmt.where(
            or_(
                StatuteMapEntry.old_ref.ilike(f"%{q}%"),
                StatuteMapEntry.new_ref.ilike(f"%{q}%"),
            )
        )
    rows = (await db.execute(stmt.limit(80))).scalars().all()
    return [
        {
            "id": str(r.id),
            "old_ref": r.old_ref,
            "new_ref": r.new_ref,
            "act_pair": r.act_pair,
            "notes": r.notes,
            "source_url": r.source_url,
            "chip": f"was {r.old_ref} → {r.new_ref}",
        }
        for r in rows
    ]


async def map_prompt_block(db: AsyncSession) -> str:
    rows = await lookup_code_map(db)
    if not rows:
        return ""
    parts = [f"{r['old_ref']}↔{r['new_ref']}" for r in rows[:40]]
    return "Verified new↔old mapping (use exactly): " + "; ".join(parts) + "."


def map_hit_for_ref(entries: list[dict[str, Any]], ref: str) -> Optional[dict[str, Any]]:
    q = _norm(ref).lower()
    for e in entries:
        if q in e["old_ref"].lower() or q in e["new_ref"].lower():
            return e
    return None
