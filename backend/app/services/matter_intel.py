"""Issue→authority brief outlines and matter-wide Q&A."""

from __future__ import annotations

import json
from typing import Any

from app.services.citation_integrity import link_claims_to_sources
from app.services.llm import get_llm


async def build_issue_brief(
    *,
    issue_title: str,
    jurisdiction: str | None,
    rollup: dict[str, Any],
    matter_summary: str | None,
    strategy: str | None = None,
) -> dict[str, Any]:
    llm = get_llm()
    provisions = rollup.get("provisions") or []
    articles = rollup.get("articles") or []
    prompt = (
        "You are A.T.A. Indian legal brief assistant.\n"
        "Map the ISSUE to authorities and draft a short brief outline.\n"
        "Return ONLY JSON: "
        '{"authorities":[{"ref":"","why":"","confidence":"high|medium|low"}],'
        '"outline":"markdown outline with Issue / Facts / Law / Application / Prayer"}\n'
        "Prefer provisions/articles already extracted from the matter. Do not invent section numbers.\n"
        f"Jurisdiction: {jurisdiction or 'India'}\n"
        f"Issue: {issue_title}\n"
        f"Strategy notes: {strategy or 'n/a'}\n"
        f"Matter summary: {(matter_summary or '')[:1500]}\n"
        f"Known provisions: {json.dumps(provisions[:20], ensure_ascii=False)}\n"
        f"Known articles: {json.dumps(articles[:15], ensure_ascii=False)}"
    )
    raw = await llm.complete(
        [{"role": "system", "content": prompt}, {"role": "user", "content": "Produce the brief JSON."}],
        mode="professional",
        temperature=0.1,
    )
    data = _parse_json(raw)
    authorities = data.get("authorities") if isinstance(data.get("authorities"), list) else []
    # Fallback: seed from rollup
    if not authorities:
        for p in provisions[:8]:
            if isinstance(p, dict) and p.get("ref"):
                authorities.append(
                    {"ref": p["ref"], "why": p.get("why") or "From matter uploads", "confidence": p.get("confidence") or "medium"}
                )
    outline = data.get("outline") or (
        f"## Issue\n{issue_title}\n\n## Law\n"
        + "\n".join(f"- {a.get('ref')}: {a.get('why')}" for a in authorities[:10] if isinstance(a, dict))
        + "\n\n## Application\n[Apply facts to law]\n\n## Prayer\n[Relief sought]"
    )
    return {"authorities": authorities, "outline": outline}


async def ask_matter(
    *,
    question: str,
    matter_block: str,
    sources: list[dict[str, Any]] | None = None,
    language: str = "en",
) -> dict[str, Any]:
    llm = get_llm()
    prompt = (
        "You are A.T.A. matter counsel for Indian law.\n"
        "Answer ONLY from the matter materials below. Cite exhibit numbers / filenames when used.\n"
        "If materials are insufficient, say what is missing. Never invent citations.\n"
        f"Reply language: {language}.\n\n"
        f"MATTER MATERIALS:\n{matter_block[:24000]}\n"
    )
    answer = await llm.complete(
        [
            {"role": "system", "content": prompt},
            {"role": "user", "content": question},
        ],
        mode="professional",
        temperature=0.15,
    )
    src = list(sources or [])
    integrity = await link_claims_to_sources(answer, src)
    score = float(integrity.get("integrity_score") or 0)
    confidence = "high" if score >= 0.85 else "medium" if score >= 0.55 else "low"
    # Simple doc anchors: filenames mentioned
    anchors: list[dict[str, str]] = []
    lower = answer.lower()
    for line in matter_block.splitlines():
        if line.startswith("### File:") or line.startswith("Exhibit "):
            label = line.replace("### File:", "").strip()
            key = label.split("(")[0].strip().lower()
            if key and key[:20] in lower:
                anchors.append({"label": label[:200], "kind": "document"})
    return {
        "answer": answer,
        "citations": src,
        "doc_anchors": anchors[:12],
        "confidence": confidence,
        "integrity": integrity,
    }


def _parse_json(raw: str) -> dict[str, Any]:
    text = (raw or "").strip()
    if text.startswith("```"):
        text = text.strip("`")
        if text.startswith("json"):
            text = text[4:].strip()
    try:
        start = text.find("{")
        end = text.rfind("}")
        if start >= 0 and end > start:
            return json.loads(text[start : end + 1])
    except Exception:
        pass
    return {}
