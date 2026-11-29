"""Contract review, clause extract/compare, chronology, diligence Q&A."""

from __future__ import annotations

import json
import re
from typing import Any

from app.services.llm import get_llm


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
    return {"summary": text[:2500]}


async def contract_review(text: str, *, focus: str | None = None) -> dict[str, Any]:
    excerpt = (text or "")[:20000]
    if not excerpt.strip():
        return {"summary": "No text to review.", "risks": [], "missing_clauses": [], "redlines": []}
    system = (
        "You are A.T.A. contract review counsel for India-facing agreements.\n"
        "Return ONLY JSON:\n"
        "{\n"
        '  "summary": "…",\n'
        '  "governing_law_guess": "…",\n'
        '  "risks": [{"severity":"high|medium|low","clause":"…","issue":"…","why":"…","suggested_fixline":"proposed replacement language"}],\n'
        '  "missing_clauses": [{"clause":"Indemnity / Termination / …","why_needed":"…","fallback_language":"…"}],\n'
        '  "favorable": ["…"],\n'
        '  "negotiation_priorities": ["…"],\n'
        '  "disclaimer": "AI review — have a lawyer finalize."\n'
        "}"
    )
    llm = get_llm()
    raw = await llm.complete(
        [
            {"role": "system", "content": system},
            {"role": "user", "content": f"Focus: {focus or 'general commercial'}\n\nContract text:\n{excerpt}"},
        ],
        mode="professional",
        temperature=0.2,
    )
    return _parse_json(raw)


async def extract_clauses(text: str) -> dict[str, Any]:
    excerpt = (text or "")[:18000]
    system = (
        "Extract key clauses from this legal/business document into JSON:\n"
        "{\n"
        '  "clauses": [{"title":"…","text":"short excerpt","category":"payment|termination|liability|ip|confidentiality|dispute|other"}],\n'
        '  "parties": ["…"],\n'
        '  "dates": ["…"],\n'
        '  "amounts": ["…"]\n'
        "}"
    )
    llm = get_llm()
    raw = await llm.complete(
        [
            {"role": "system", "content": system},
            {"role": "user", "content": excerpt or "(empty)"},
        ],
        mode="professional",
        temperature=0.1,
    )
    return _parse_json(raw)


async def compare_clauses(doc_a: str, doc_b: str, *, label_a: str = "A", label_b: str = "B") -> dict[str, Any]:
    system = (
        "Compare two documents' clauses. Return ONLY JSON:\n"
        "{\n"
        '  "overview": "…",\n'
        '  "aligned": [{"topic":"…","note":"…"}],\n'
        '  "divergences": [{"topic":"…","doc_a":"…","doc_b":"…","risk":"high|medium|low","recommendation":"…"}],\n'
        '  "only_in_a": ["…"],\n'
        '  "only_in_b": ["…"]\n'
        "}"
    )
    llm = get_llm()
    raw = await llm.complete(
        [
            {"role": "system", "content": system},
            {
                "role": "user",
                "content": f"Document {label_a}:\n{doc_a[:9000]}\n\nDocument {label_b}:\n{doc_b[:9000]}",
            },
        ],
        mode="professional",
        temperature=0.15,
    )
    return _parse_json(raw)


async def extract_chronology(text: str) -> dict[str, Any]:
    system = (
        "Build a chronology / timeline from the document. Return ONLY JSON:\n"
        "{\n"
        '  "events": [{"date":"YYYY-MM-DD or partial","approx":true,"event":"…","actors":["…"],"source_snippet":"…"}],\n'
        '  "tables_detected": [{"title":"…","headers":["…"],"rows":[["…"]]}],\n'
        '  "gaps": ["missing dates / unclear facts"]\n'
        "}\n"
        "Order events chronologically. Include tables if present."
    )
    llm = get_llm()
    raw = await llm.complete(
        [
            {"role": "system", "content": system},
            {"role": "user", "content": (text or "")[:20000]},
        ],
        mode="professional",
        temperature=0.1,
    )
    return _parse_json(raw)


async def diligence_qa(
    question: str,
    *,
    matter_text: str,
    case_title: str | None = None,
) -> dict[str, Any]:
    system = (
        "You are A.T.A. due-diligence analyst. Answer ONLY from the provided matter file.\n"
        "Return ONLY JSON:\n"
        "{\n"
        '  "answer": "…",\n'
        '  "citations_from_file": [{"snippet":"…","why":"…"}],\n'
        '  "gaps": ["what is missing from the file"],\n'
        '  "follow_ups": ["questions to ask the client"],\n'
        '  "confidence": "high|medium|low"\n'
        "}\n"
        "If the file does not support an answer, say so clearly."
    )
    llm = get_llm()
    raw = await llm.complete(
        [
            {"role": "system", "content": system},
            {
                "role": "user",
                "content": (
                    f"Matter: {case_title or 'Case file'}\nQuestion: {question}\n\n"
                    f"Matter materials:\n{matter_text[:24000]}"
                ),
            },
        ],
        mode="professional",
        temperature=0.15,
    )
    return _parse_json(raw)
