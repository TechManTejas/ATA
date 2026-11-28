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


def extract_claim_anchors(text: str) -> list[str]:
    found = CLAIM_RE.findall(text or "")
    # normalize unique preserving order
    out: list[str] = []
    seen: set[str] = set()
    for f in found:
        key = f.strip().lower()
        if key and key not in seen:
            seen.add(key)
            out.append(f.strip())
    return out[:40]


async def link_claims_to_sources(
    answer: str,
    sources: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    anchors = extract_claim_anchors(answer)
    sources = sources or []
    system = (
        "You verify citation integrity for an Indian legal answer.\n"
        "Return ONLY JSON:\n"
        "{\n"
        '  "claims": [{"claim":"short claim","anchor":"Art./S./case","source_title":"… or null","source_url":"… or null","status":"supported|unsupported|needs_verify","note":"…"}],\n'
        '  "unsupported_count": 0,\n'
        '  "integrity_score": 0.0,\n'
        '  "recommendation": "…"\n'
        "}\n"
        "Mark invent-looking cites as unsupported. Prefer linking to provided sources."
    )
    llm = get_llm()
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
    )
    text = (raw or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        data = json.loads(text)
        if not isinstance(data, dict):
            raise ValueError("bad")
    except Exception:
        claims = [
            {
                "claim": a,
                "anchor": a,
                "source_title": None,
                "source_url": None,
                "status": "needs_verify",
                "note": "Automatic anchor; run full verify with LLM.",
            }
            for a in anchors
        ]
        data = {
            "claims": claims,
            "unsupported_count": 0,
            "integrity_score": 0.5 if anchors else 0.0,
            "recommendation": "Verify each citation on India Code / SCI portals.",
        }
    data["anchors_detected"] = anchors
    data["source_count"] = len(sources)
    return data
