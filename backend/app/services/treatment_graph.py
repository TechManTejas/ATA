from __future__ import annotations

import re
from typing import Any

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.legal_extra import JudgmentNode, TreatmentEdge


def _tokens(s: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", (s or "").lower()))


async def graph_treatment(db: AsyncSession, citation: str) -> dict[str, Any] | None:
    """Lookup curated landmark graph. Returns None if no match."""
    q = (citation or "").strip()
    if not q:
        return None
    nodes = (await db.execute(select(JudgmentNode))).scalars().all()
    if not nodes:
        return None

    q_tok = _tokens(q)
    best: JudgmentNode | None = None
    best_score = 0
    for n in nodes:
        blob = f"{n.name} {n.citation} {n.cite_key}"
        if q.lower() in blob.lower() or n.citation.lower() in q.lower():
            score = 10
        else:
            score = len(q_tok & _tokens(blob))
        if score > best_score:
            best_score = score
            best = n
    if not best or best_score < 2:
        return None

    edges = (
        await db.execute(
            select(TreatmentEdge).where(
                or_(
                    TreatmentEdge.from_cite_key == best.cite_key,
                    TreatmentEdge.to_cite_key == best.cite_key,
                )
            )
        )
    ).scalars().all()

    related_keys = set()
    signals = []
    for e in edges:
        other = e.to_cite_key if e.from_cite_key == best.cite_key else e.from_cite_key
        related_keys.add(other)
        signals.append(
            {
                "label": e.relation,
                "note": e.note or "",
                "confidence": "high",
                "peer_key": other,
                "direction": "outgoing" if e.from_cite_key == best.cite_key else "incoming",
            }
        )

    peers = []
    if related_keys:
        peer_nodes = (
            await db.execute(select(JudgmentNode).where(JudgmentNode.cite_key.in_(list(related_keys))))
        ).scalars().all()
        peers = [
            {
                "cite_key": p.cite_key,
                "name": p.name,
                "citation": p.citation,
                "holding": p.holding,
                "year": p.year,
            }
            for p in peer_nodes
        ]

    negative = any(s["label"] == "overruled" and s["direction"] == "incoming" for s in signals)
    status = "negative" if negative else ("positive" if signals else "neutral")
    return {
        "citation": best.citation,
        "normalized_name": best.name,
        "cite_key": best.cite_key,
        "status": status,
        "signals": signals,
        "later_treatment": [
            {
                "case": p["name"],
                "citation": p["citation"],
                "treatment": next(
                    (s["label"] for s in signals if s["peer_key"] == p["cite_key"]),
                    "cited",
                ),
                "year": str(p["year"] or ""),
            }
            for p in peers
        ],
        "related_authorities": peers,
        "graph_path": [
            {"from": e.from_cite_key, "to": e.to_cite_key, "relation": e.relation}
            for e in edges
        ],
        "still_good_law": not negative,
        "practice_note": best.holding or "",
        "verify_on": [best.source_url or "https://www.sci.gov.in/"],
        "confidence": "high",
        "source": "landmark_graph",
        "disclaimer": "Curated landmark graph MVP — not a complete citator. Verify on official reporters.",
    }
