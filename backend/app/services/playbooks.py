"""Matter-type playbooks / workflows for Indian legal situations."""

from __future__ import annotations

from typing import Any

PLAYBOOKS: list[dict[str, Any]] = [
    {
        "id": "fir_refusal",
        "title": "FIR refused by police",
        "category": "criminal",
        "jurisdictions": ["India", "all states"],
        "summary": "Escalate when police refuse to register a cognizable FIR.",
        "steps": [
            {
                "id": "1",
                "title": "Record the refusal",
                "detail": "Note station, officer name/belt number, date/time, and what was said. Keep any written refusal.",
            },
            {
                "id": "2",
                "title": "Written complaint to SP / DCP",
                "detail": "Send a detailed complaint by RPAD/Speed Post or email under S. 173(4), BNSS 2023 (old S. 154(3) CrPC).",
                "citations": ["S. 173(4), BNSS 2023 (old S. 154(3) CrPC)"],
            },
            {
                "id": "3",
                "title": "Magistrate application",
                "detail": "If no action, apply under S. 175(3), BNSS 2023 (old S. 156(3) CrPC) for investigation / FIR direction.",
                "citations": ["S. 175(3), BNSS 2023 (old S. 156(3) CrPC)", "Lalita Kumari v. Govt. of U.P., (2014) 2 SCC 1"],
            },
            {
                "id": "4",
                "title": "Parallel remedies",
                "detail": "Consider State Human Rights Commission, High Court Art. 226, or S. 199 BNS (public servant refusing to record information).",
                "citations": ["Art. 226, Constitution of India", "S. 199, BNS 2023 (old S. 166A IPC)"],
            },
        ],
        "checklist": ["Written complaint copy", "Postal receipt", "ID proof", "Incident chronology"],
        "draft_templates": ["sp_complaint", "magistrate_175_3"],
    },
    {
        "id": "unpaid_wages",
        "title": "Unpaid salary / wages",
        "category": "labour",
        "jurisdictions": ["India", "state labour"],
        "summary": "Recover unpaid wages from a private employer.",
        "steps": [
            {
                "id": "1",
                "title": "Demand in writing",
                "detail": "Send a written demand for dues with wage period, amount, and deadline. Keep acknowledgment.",
            },
            {
                "id": "2",
                "title": "Code on Wages claim",
                "detail": "File before the appropriate authority under the Code on Wages, 2019 / state rules; use Shram Suvidha where available.",
                "citations": ["Code on Wages, 2019", "Art. 21, Constitution of India"],
            },
            {
                "id": "3",
                "title": "Labour office / portal",
                "detail": "Approach Deputy Labour Commissioner / state labour department; preserve appointment letters and bank statements.",
            },
        ],
        "checklist": ["Appointment letter", "Salary slips", "Bank statements", "Demand letter"],
        "draft_templates": ["wage_demand"],
    },
    {
        "id": "bail",
        "title": "Bail / arrest rights",
        "category": "criminal",
        "jurisdictions": ["India"],
        "summary": "Protect rights on arrest and seek bail under BNSS.",
        "steps": [
            {
                "id": "1",
                "title": "Arrest safeguards",
                "detail": "Grounds of arrest, inform relative, lawyer, medical exam, produce before Magistrate within 24 hours.",
                "citations": [
                    "Art. 22, Constitution of India",
                    "S. 47, BNSS 2023 (old S. 50 CrPC)",
                    "S. 48, BNSS 2023 (old S. 50A CrPC)",
                    "S. 58, BNSS 2023 (old S. 57 CrPC)",
                    "D.K. Basu v. State of W.B., (1997) 1 SCC 416",
                ],
            },
            {
                "id": "2",
                "title": "Regular / anticipatory bail",
                "detail": "Apply under S. 480/482 BNSS (old 437/438 CrPC) with facts, antecedents, and cooperation undertakings.",
                "citations": ["S. 480, BNSS 2023 (old S. 437 CrPC)", "S. 482, BNSS 2023 (old S. 438 CrPC)"],
            },
        ],
        "checklist": ["Arrest memo", "FIR copy", "ID of relative", "Medical report"],
        "draft_templates": ["bail_application"],
    },
    {
        "id": "eviction_deposit",
        "title": "Tenant deposit / eviction pressure",
        "category": "property",
        "jurisdictions": ["India", "state rent control"],
        "summary": "Recover withheld deposit and respond to unlawful eviction pressure.",
        "steps": [
            {
                "id": "1",
                "title": "Demand deposit in writing",
                "detail": "Send notice for refund of security deposit with lease terms and move-out date.",
            },
            {
                "id": "2",
                "title": "State rent / consumer forum",
                "detail": "Use state rent control authority or consumer commission depending on facts; never vacate without written terms if pressured unlawfully.",
                "citations": ["Consumer Protection Act, 2019"],
            },
        ],
        "checklist": ["Lease agreement", "Deposit proof", "Handover photos", "Notices"],
        "draft_templates": ["deposit_demand"],
    },
]


def list_playbooks() -> list[dict[str, Any]]:
    return [
        {
            "id": p["id"],
            "title": p["title"],
            "category": p["category"],
            "jurisdictions": p["jurisdictions"],
            "summary": p["summary"],
        }
        for p in PLAYBOOKS
    ]


def get_playbook(playbook_id: str) -> dict[str, Any] | None:
    for p in PLAYBOOKS:
        if p["id"] == playbook_id:
            return p
    return None


async def run_playbook_on_case(db, *, case_id, playbook_id: str) -> dict[str, Any]:
    """Materialize playbook steps as CaseIssue rows + strategy note."""
    from app.models.case import Case
    from app.models.matter import CaseIssue

    pb = get_playbook(playbook_id)
    if not pb:
        raise ValueError(f"Unknown playbook: {playbook_id}")
    case = await db.get(Case, case_id)
    if not case:
        raise ValueError("Case not found")
    created = []
    for step in pb.get("steps") or []:
        cites = step.get("citations") or []
        authorities = [{"ref": c, "why": step.get("title") or "", "confidence": "medium"} for c in cites]
        outline = (
            f"## {step.get('title')}\n\n{step.get('detail') or ''}\n\n"
            f"Checklist items: {', '.join(pb.get('checklist') or [])}"
        )
        issue = CaseIssue(
            case_id=case_id,
            title=f"[{pb['id']}] {step.get('title')}",
            status="open",
            priority="medium",
            authorities=authorities,
            outline=outline,
        )
        db.add(issue)
        created.append(step.get("id") or step.get("title"))
    strategy_bits = [
        f"Playbook: {pb['title']}",
        pb.get("summary") or "",
        "Steps: " + " → ".join(s.get("title") or "" for s in (pb.get("steps") or [])),
        "Drafts: " + ", ".join(pb.get("draft_templates") or []),
    ]
    note = "\n".join(x for x in strategy_bits if x)
    case.strategy = ((case.strategy or "") + "\n\n" + note).strip()
    await db.flush()
    return {
        "playbook_id": playbook_id,
        "title": pb["title"],
        "issues_created": len(created),
        "step_ids": created,
        "draft_templates": pb.get("draft_templates") or [],
        "checklist": pb.get("checklist") or [],
        "strategy_appended": True,
    }
