"""Deep legal research, precedent finding, and treatment-style checks."""

from __future__ import annotations

import json
import re
from typing import Any

from app.core.logging import get_logger
from app.legal.retrieval import search_chunks_for_query
from app.services.llm import get_llm

logger = get_logger("deep_research")


def _parse_json(raw: str) -> dict[str, Any]:
    text = (raw or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        data = json.loads(text)
        return data if isinstance(data, dict) else {"raw": text}
    except json.JSONDecodeError:
        match = re.search(r"\{[\s\S]*\}", text)
        if match:
            try:
                data = json.loads(match.group(0))
                if isinstance(data, dict):
                    return data
            except json.JSONDecodeError:
                pass
    return {"summary": text[:3000], "pin_cites": [], "authorities": [], "uncertainty": "Could not parse structured research JSON."}


async def deep_research(
    query: str,
    *,
    jurisdiction: str | None = None,
    db=None,
    include_web: bool = True,
) -> dict[str, Any]:
    corpus = []
    if db is not None:
        corpus = await search_chunks_for_query(db, query, jurisdiction=jurisdiction, limit=8)

    system = (
        "You are A.T.A. Indian legal research counsel. Produce rigorous research with pin cites.\n"
        "Return ONLY JSON:\n"
        "{\n"
        '  "issue": "framed legal issue",\n'
        '  "jurisdiction": "Central / State / both",\n'
        '  "summary": "executive answer in 4-6 sentences",\n'
        '  "pin_cites": [{"authority":"Art. 21, Constitution / S. 173 BNSS / Case (Year) SCC …","pin":"para/section","proposition":"what it stands for","confidence":"high|medium|low","source_url":"official if known"}],\n'
        '  "statutes": [{"name":"…","sections":["…"],"why":"…"}],\n'
        '  "cases": [{"name":"…","citation":"…","holding":"…","relevance":"…"}],\n'
        '  "procedure": ["step"],\n'
        '  "counter_arguments": ["…"],\n'
        '  "uncertainty": "gaps / what to verify",\n'
        '  "disclaimer": "General legal information, not counsel."\n'
        "}\n"
        "Prefer BNS/BNSS/BSA 2023 with old IPC/CrPC in brackets. Never invent citations; mark confidence low if unsure.\n"
        f"Focus jurisdiction: {jurisdiction or 'India (central + relevant state)'}."
    )
    user = (
        f"Research question: {query}\n\n"
        f"Local corpus hits: {json.dumps(corpus)[:6000]}\n"
        "Use corpus where relevant and note official portals (India Code, legislative.gov.in, SCI, eGazette)."
    )
    llm = get_llm()
    messages = [{"role": "system", "content": system}, {"role": "user", "content": user}]
    try:
        if include_web:
            raw, web = await llm.complete_grounded(messages, mode="professional", web_search=True, temperature=0.15)
        else:
            raw = await llm.complete(messages, mode="professional", temperature=0.15)
            web = []
    except Exception as exc:
        logger.warning("deep_research_fallback", error=str(exc)[:200])
        raw = await llm.complete(messages, mode="professional", temperature=0.15)
        web = []

    data = _parse_json(raw)
    data["corpus_hits"] = corpus
    data["web_sources"] = web or []
    data["query"] = query
    data["requested_jurisdiction"] = jurisdiction
    return data


async def find_precedents(
    facts: str,
    *,
    jurisdiction: str | None = None,
    issue: str | None = None,
    db=None,
) -> dict[str, Any]:
    query = f"{issue or ''} {facts}".strip()
    corpus = await search_chunks_for_query(db, query, jurisdiction=jurisdiction, limit=6) if db is not None else []
    system = (
        "You are A.T.A. precedent analyst for Indian law. Find analogous authorities.\n"
        "Return ONLY JSON:\n"
        "{\n"
        '  "issue_framed": "…",\n'
        '  "precedents": [{"case":"Name v. Name","citation":"(Year) … SCC …","court":"SCI/HC","holding":"…","similarity":"high|medium|low","distinguishing_factors":["…"],"how_to_use":"…","confidence":"high|medium|low"}],\n'
        '  "statutes_to_pair": [{"ref":"…","why":"…"}],\n'
        '  "research_gaps": ["…"],\n'
        '  "disclaimer": "Verify on SCI / High Court portals."\n'
        "}\n"
        "Do not invent case names. If uncertain, fewer precedents with low confidence."
    )
    llm = get_llm()
    raw, web = await llm.complete_grounded(
        [
            {"role": "system", "content": system},
            {
                "role": "user",
                "content": (
                    f"Jurisdiction: {jurisdiction or 'India'}\nIssue: {issue or 'n/a'}\nFacts:\n{facts}\n\n"
                    f"Corpus: {json.dumps(corpus)[:4000]}"
                ),
            },
        ],
        mode="professional",
        web_search=True,
        temperature=0.15,
    )
    data = _parse_json(raw)
    data["corpus_hits"] = corpus
    data["web_sources"] = web or []
    return data


async def treatment_check(
    citation: str,
    *,
    proposition: str | None = None,
    db=None,
) -> dict[str, Any]:
    """Graph-first landmark treatment; LLM fill gaps at low confidence."""
    if db is not None:
        try:
            from app.services.treatment_graph import graph_treatment

            hit = await graph_treatment(db, citation)
            if hit:
                hit["input_citation"] = citation
                hit["proposition"] = proposition
                return hit
        except Exception:
            pass

    system = (
        "You are A.T.A. citation treatment analyst (India). Mimic Shepard's/KeyCite style caution.\n"
        "Return ONLY JSON:\n"
        "{\n"
        '  "citation": "normalized citation",\n'
        '  "status": "positive|caution|negative|neutral|unknown",\n'
        '  "signals": [{"label":"followed|distinguished|overruled|criticized|explained|cited","note":"…","confidence":"high|medium|low"}],\n'
        '  "later_treatment": [{"case":"…","citation":"…","treatment":"…","year":"…"}],\n'
        '  "still_good_law": true,\n'
        '  "practice_note": "how a lawyer should use this cite today",\n'
        '  "verify_on": ["https://www.sci.gov.in/", "India Code / High Court websites"],\n'
        '  "disclaimer": "Not a formal citator. Verify on official reporters/portals."\n'
        "}\n"
        "If you cannot verify, status=unknown and still_good_law=false."
    )
    llm = get_llm()
    raw, web = await llm.complete_grounded(
        [
            {"role": "system", "content": system},
            {
                "role": "user",
                "content": f"Citation: {citation}\nProposition (optional): {proposition or 'n/a'}",
            },
        ],
        mode="professional",
        web_search=True,
        temperature=0.1,
    )
    data = _parse_json(raw)
    data["web_sources"] = web or []
    data["input_citation"] = citation
    data["confidence"] = "low"
    data["source"] = "llm_heuristic"
    return data
