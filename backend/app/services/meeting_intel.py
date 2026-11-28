"""Meeting / client-call transcript → issues + follow-ups."""

from __future__ import annotations

import json
import re
from typing import Any

from app.services.llm import get_llm


def _parse(raw: str) -> dict[str, Any]:
    text = (raw or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        data = json.loads(text)
        return data if isinstance(data, dict) else {"summary": text}
    except json.JSONDecodeError:
        m = re.search(r"\{[\s\S]*\}", text)
        if m:
            try:
                data = json.loads(m.group(0))
                if isinstance(data, dict):
                    return data
            except json.JSONDecodeError:
                pass
    return {"summary": text[:3000], "issues": [], "follow_ups": []}


async def analyse_transcript(
    transcript: str,
    *,
    language: str = "en",
    case_title: str | None = None,
) -> dict[str, Any]:
    system = (
        "You are A.T.A. meeting analyst for Indian legal practice.\n"
        "From a client/call transcript, extract structured work product.\n"
        "Return ONLY JSON:\n"
        "{\n"
        '  "summary": "…",\n'
        '  "parties": ["…"],\n'
        '  "issues": [{"issue":"…","urgency":"high|medium|low","legal_angle":"…"}],\n'
        '  "facts": ["…"],\n'
        '  "follow_ups": [{"owner":"client|lawyer|ata","task":"…","deadline_hint":"…"}],\n'
        '  "documents_to_collect": ["…"],\n'
        '  "suggested_playbook": "fir_refusal|unpaid_wages|bail|eviction_deposit|null",\n'
        '  "draft_suggestions": ["legal_notice|sp_complaint|…"],\n'
        '  "language_note": "language used by client"\n'
        "}\n"
        f"Respond with issue titles in language code {language} when the client spoke that language; keep JSON keys in English."
    )
    llm = get_llm()
    raw = await llm.complete(
        [
            {"role": "system", "content": system},
            {
                "role": "user",
                "content": f"Case context: {case_title or 'n/a'}\n\nTranscript:\n{transcript[:20000]}",
            },
        ],
        mode="professional",
        temperature=0.2,
    )
    data = _parse(raw)
    data["transcript_chars"] = len(transcript or "")
    return data
