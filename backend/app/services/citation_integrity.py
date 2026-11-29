"""Link claims in an answer to sources for citation integrity."""

from __future__ import annotations

import json
import re
from typing import Any

from app.services.llm import get_llm

CLAIM_RE = re.compile(
    r"(Art\.?\s*\d+[A-Za-z0-9().\-]*|S\.?\s*\d+[A-Za-z0-9().\-]*|Section\s+\d+[A-Za-z0-9().\-]*|"
    r"BNSS|BNS|BSA|CrPC|IPC|Constitution|[A-Z][A-Za-z.]+ v\.? [A-Z][A-Za-z.\s]+)",
    re.IGNORECASE,
)

# Known primary authorities we can weakly validate without a full statute DB
KNOWN_AUTHORITY_HINTS = [
    r"art\.?\s*14\b",
    r"art\.?\s*19\b",
    r"art\.?\s*21\b",
    r"art\.?\s*22\b",
    r"art\.?\s*32\b",
    r"art\.?\s*226\b",
    r"\bbnss\b",
    r"\bbns\b",
    r"\bbsa\b",
    r"s\.?\s*173\b",
    r"s\.?\s*175\b",
    r"s\.?\s*35\b",
    r"s\.?\s*47\b",
    r"lalita\s+kumari",
    r"code on wages",
    r"consumer protection",
]


def extract_claim_anchors(text: str) -> list[str]:
    found = CLAIM_RE.findall(text or "")
    out: list[str] = []
    seen: set[str] = set()
    for f in found:
        key = f.strip().lower()
        if key and key not in seen:
            seen.add(key)
            out.append(f.strip())
    return out[:40]


def _anchor_in_sources(anchor: str, sources: list[dict[str, Any]]) -> bool:
    a = (anchor or "").lower()
    for s in sources:
        blob = " ".join(
            str(s.get(k) or "")
            for k in ("title", "provision_ref", "ref", "authority", "snippet", "source_url", "pin")
        ).lower()
        if a and a[:12] in blob:
            return True
        # loose: Art. 21 vs article 21
        digits = re.findall(r"\d+[a-z]?", a)
        if digits and any(d in blob for d in digits):
            if "art" in a and "art" in blob:
                return True
            if re.search(r"\bs\.?\s*" + re.escape(digits[0]), blob):
                return True
    return False


def _looks_like_known_authority(anchor: str) -> bool:
    a = (anchor or "").lower()
    return any(re.search(p, a) for p in KNOWN_AUTHORITY_HINTS)


def _map_hit_for_anchor(anchor: str) -> dict[str, Any] | None:
    """Prefer verified IPC/CrPC ↔ BNS/BNSS/BSA map entries as higher trust."""
    try:
        from app.services.statute_map import resolve_ref_sync

        hits = resolve_ref_sync(anchor)
        return hits[0] if hits else None
    except Exception:
        return None


def _deterministic_score(
    anchors: list[str],
    sources: list[dict[str, Any]],
    llm_claims: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Corpus/source-grounded floor — never trust LLM score alone."""
    claims: list[dict[str, Any]] = []
    unsupported = 0
    for a in anchors:
        linked = _anchor_in_sources(a, sources)
        mapped = _map_hit_for_anchor(a)
        known = _looks_like_known_authority(a) or bool(mapped)
        if linked or mapped:
            status = "supported"
        elif known:
            status = "needs_verify"
        else:
            status = "unsupported"
            unsupported += 1
        llm_note = ""
        if llm_claims:
            for c in llm_claims:
                if isinstance(c, dict) and (c.get("anchor") or "").lower() == a.lower():
                    if c.get("status") == "unsupported" and not mapped:
                        status = "unsupported"
                        unsupported = max(unsupported, sum(1 for x in claims if x.get("status") == "unsupported") + 1)
                    llm_note = str(c.get("note") or "")
                    break
        map_note = ""
        if mapped:
            map_note = f"Map-backed: {mapped.get('old_ref')} → {mapped.get('new_ref')}"
        claims.append(
            {
                "claim": a,
                "anchor": a,
                "source_title": next(
                    (
                        s.get("title")
                        for s in sources
                        if _anchor_in_sources(a, [s])
                    ),
                    mapped.get("new_ref") if mapped else None,
                ),
                "source_url": (mapped.get("source_url") if mapped else None),
                "status": status,
                "map_backed": bool(mapped),
                "note": llm_note or map_note or (
                    "Matched provided sources"
                    if linked
                    else "Known authority pattern — confirm on India Code / SCI"
                    if known
                    else "No matching source; treat as unverified"
                ),
            }
        )
    # Recount unsupported after merges
    unsupported = sum(1 for c in claims if c.get("status") == "unsupported")
    needs = sum(1 for c in claims if c.get("status") == "needs_verify")
    if not anchors:
        score = 0.4 if not sources else 0.6
    else:
        supported = sum(1 for c in claims if c.get("status") == "supported")
        score = (supported + 0.4 * needs) / max(len(anchors), 1)
        score = max(0.0, min(1.0, score - 0.15 * unsupported))
    return {
        "claims": claims,
        "unsupported_count": unsupported,
        "integrity_score": round(score, 3),
        "recommendation": (
            "All anchors linked to provided sources."
            if unsupported == 0 and needs == 0
            else "Verify unmarked cites on India Code / SCI / High Court portals before filing."
        ),
        "method": "deterministic+sources",
    }


async def link_claims_to_sources(
    answer: str,
    sources: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    anchors = extract_claim_anchors(answer)
    sources = sources or []
    # Deterministic baseline first (fail-closed on empty/ambiguous)
    base = _deterministic_score(anchors, sources)

    system = (
        "You verify citation integrity for an Indian legal answer.\n"
        "Return ONLY JSON:\n"
        "{\n"
        '  "claims": [{"claim":"short claim","anchor":"Art./S./case","source_title":"… or null",'
        '"source_url":"… or null","status":"supported|unsupported|needs_verify","note":"…"}],\n'
        '  "unsupported_count": 0,\n'
        '  "integrity_score": 0.0,\n'
        '  "recommendation": "…"\n'
        "}\n"
        "Mark invent-looking cites as unsupported. Prefer linking to provided sources. "
        "Never invent a high integrity_score when anchors lack sources."
    )
    llm = get_llm()
    try:
        raw = await llm.complete(
            [
                {"role": "system", "content": system},
                {
                    "role": "user",
                    "content": (
                        f"Anchors detected: {anchors}\nSources: {json.dumps(sources)[:5000]}\n\nAnswer:\n{answer[:8000]}"
                    ),
                },
            ],
            mode="professional",
            temperature=0.1,
            training_consent=False,
        )
        text = (raw or "").strip()
        if text.startswith("```"):
            text = re.sub(r"^```(?:json)?\s*", "", text)
            text = re.sub(r"\s*```$", "", text)
        data = json.loads(text)
        if not isinstance(data, dict):
            raise ValueError("bad")
        llm_claims = data.get("claims") if isinstance(data.get("claims"), list) else []
        # Recompute with LLM claim statuses as hints — never take LLM score raw
        merged = _deterministic_score(anchors, sources, llm_claims)
        llm_score = float(data.get("integrity_score") or 0)
        # Cap: final score cannot exceed min(deterministic, llm+0.05)
        merged["integrity_score"] = round(min(merged["integrity_score"], llm_score + 0.05, 1.0), 3)
        if data.get("recommendation"):
            merged["recommendation"] = data["recommendation"]
        merged["method"] = "deterministic+llm_capped"
        merged["llm_parse_ok"] = True
        data = merged
    except Exception:
        # Fail closed: low score when we cannot verify
        data = base
        data["integrity_score"] = round(min(float(base["integrity_score"]), 0.35 if anchors else 0.2), 3)
        data["unsupported_count"] = max(
            int(base["unsupported_count"]),
            len([a for a in anchors if not _anchor_in_sources(a, sources)]),
        )
        data["recommendation"] = "Verifier unavailable — treat all cites as unverified until checked on India Code / SCI."
        data["llm_parse_ok"] = False
        data["method"] = "deterministic_fail_closed"

    data["anchors_detected"] = anchors
    data["source_count"] = len(sources)
    data["send_ready"] = (
        float(data.get("integrity_score") or 0) >= 0.7 and int(data.get("unsupported_count") or 0) == 0
    )
    return data
