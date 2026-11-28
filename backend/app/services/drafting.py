"""Legal drafting from templates + case facts."""

from __future__ import annotations

import json
import re
from typing import Any

from app.services.llm import get_llm

TEMPLATES: list[dict[str, Any]] = [
    {
        "id": "sp_complaint",
        "title": "Complaint to SP / DCP (FIR refusal)",
        "category": "criminal",
        "description": "Written complaint under S. 173(4) BNSS when police refuse FIR.",
    },
    {
        "id": "magistrate_175_3",
        "title": "Magistrate application (S. 175(3) BNSS)",
        "category": "criminal",
        "description": "Application seeking direction for investigation / FIR registration.",
    },
    {
        "id": "wage_demand",
        "title": "Demand for unpaid wages",
        "category": "labour",
        "description": "Employer demand letter for salary arrears.",
    },
    {
        "id": "bail_application",
        "title": "Bail application outline",
        "category": "criminal",
        "description": "Structured bail application with BNSS provisions.",
    },
    {
        "id": "deposit_demand",
        "title": "Security deposit demand",
        "category": "property",
        "description": "Notice to landlord for refund of deposit.",
    },
    {
        "id": "legal_notice",
        "title": "General legal notice",
        "category": "general",
        "description": "Formal legal notice from facts + desired relief.",
    },
    {
        "id": "client_email",
        "title": "Client update email",
        "category": "general",
        "description": "Plain-language status email to client.",
    },
    {
        "id": "research_memo",
        "title": "Internal research memo",
        "category": "research",
        "description": "Issue, authorities, analysis, recommendation.",
    },
]


def list_templates() -> list[dict[str, Any]]:
    return TEMPLATES


async def draft_document(
    template_id: str,
    *,
    facts: str,
    jurisdiction: str | None = None,
    parties: dict[str, str] | None = None,
    language: str = "en",
    extra_instructions: str | None = None,
) -> dict[str, Any]:
    tmpl = next((t for t in TEMPLATES if t["id"] == template_id), None)
    if not tmpl:
        raise ValueError(f"Unknown template: {template_id}")

    system = (
        "You are A.T.A. drafting assistant for Indian legal practice.\n"
        "Draft a complete, usable first draft. Use formal structure with headings.\n"
        "Cite BNSS/BNS/Constitution accurately when relevant; do not invent section numbers.\n"
        "Return ONLY JSON:\n"
        "{\n"
        '  "title": "…",\n'
        '  "format": "notice|petition|email|memo",\n'
        '  "body_markdown": "full draft in markdown",\n'
        '  "placeholders": ["fields the user must fill"],\n'
        '  "citations_used": ["…"],\n'
        '  "disclaimer": "Draft only — review by a qualified advocate before filing/sending."\n'
        "}\n"
        f"Reply language for body_markdown: {language}. "
        "If language is hi/mr/bn/ta/te/kn/ml/gu/pa/or/as/ur, write the FULL draft in that language "
        "(keep statute abbreviations like BNSS, FIR, Art. in Latin script)."
    )
    parties = parties or {}
    llm = get_llm()
    raw = await llm.complete(
        [
            {"role": "system", "content": system},
            {
                "role": "user",
                "content": (
                    f"Template: {tmpl['title']} ({tmpl['id']})\n"
                    f"Jurisdiction: {jurisdiction or 'India'}\n"
                    f"Parties: {json.dumps(parties)}\n"
                    f"Facts:\n{facts}\n"
                    f"Extra instructions: {extra_instructions or 'none'}"
                ),
            },
        ],
        mode="professional",
        temperature=0.25,
        training_consent=False,
    )
    text = (raw or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        data = json.loads(text)
        if not isinstance(data, dict):
            raise ValueError("not dict")
    except Exception:
        data = {
            "title": tmpl["title"],
            "format": "notice",
            "body_markdown": raw,
            "placeholders": [],
            "citations_used": [],
            "disclaimer": "Draft only — review before use.",
        }
    data["template_id"] = template_id
    data["template_title"] = tmpl["title"]
    return data
