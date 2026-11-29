"""India procedure agents — checklist + drafts + portal links (not live e-filing)."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.legal.retrieval import search_chunks_for_query
from app.services import drafting as drafting_svc
from app.services.india_portals import portals_for
from app.services.playbooks import run_playbook_on_case

PROCEDURES = {
    "fir_refusal": {
        "playbook_id": "fir_refusal",
        "draft_template": "magistrate_175_3",
        "pack_type": "fir_complaint",
        "query": "FIR refusal BNSS 173(4) 175(3) Lalita Kumari",
        "portal_kind": "police",
    },
    "bail": {
        "playbook_id": "bail",
        "draft_template": "bail_application",
        "pack_type": "bail",
        "query": "anticipatory bail BNSS 482 Arnesh Kumar",
        "portal_kind": "court",
    },
    "unpaid_wages": {
        "playbook_id": "unpaid_wages",
        "draft_template": "wage_demand",
        "pack_type": "legal_notice",
        "query": "unpaid wages Code on Wages",
        "portal_kind": "labour",
    },
    "eviction_deposit": {
        "playbook_id": "eviction_deposit",
        "draft_template": "deposit_demand",
        "pack_type": "legal_notice",
        "query": "security deposit landlord tenant",
        "portal_kind": "legal_aid",
    },
    "consumer": {
        "playbook_id": "unpaid_wages",
        "draft_template": "legal_notice",
        "pack_type": "generic_petition",
        "query": "consumer complaint Consumer Protection Act 2019",
        "portal_kind": "consumer",
    },
}


async def run_procedure(
    db: AsyncSession,
    *,
    case_id: UUID,
    procedure_id: str,
    facts: str = "",
    jurisdiction: str | None = None,
) -> dict[str, Any]:
    spec = PROCEDURES.get(procedure_id) or PROCEDURES["fir_refusal"]
    steps: list[dict[str, Any]] = []

    steps.append(
        {
            "id": "gather",
            "status": "done",
            "label": "Gather facts",
            "detail": (facts[:500] if facts else "Using case summary / vault"),
        }
    )

    pb_result: dict[str, Any] = {}
    try:
        pb_result = await run_playbook_on_case(db, case_id=case_id, playbook_id=spec["playbook_id"])
        steps.append(
            {
                "id": "issues",
                "status": "done",
                "label": "Create issues from playbook",
                "detail": f"Created {len(pb_result.get('created_issues') or [])} issues",
                "data": pb_result,
            }
        )
    except Exception as exc:  # noqa: BLE001
        steps.append({"id": "issues", "status": "error", "label": "Create issues", "detail": str(exc)})

    corpus = await search_chunks_for_query(db, spec["query"], jurisdiction=jurisdiction, limit=5)
    steps.append(
        {
            "id": "corpus",
            "status": "done",
            "label": "Pull primary-law cites",
            "detail": f"{len(corpus)} corpus hits",
            "data": corpus,
        }
    )

    draft: dict[str, Any] = {}
    try:
        draft = await drafting_svc.draft_document(
            template_id=spec["draft_template"],
            facts=facts or spec["query"],
            jurisdiction=jurisdiction or "India",
        )
        steps.append(
            {
                "id": "draft",
                "status": "done",
                "label": "Draft from template",
                "detail": draft.get("title") or spec["draft_template"],
            }
        )
    except TypeError:
        try:
            draft = await drafting_svc.draft_document(
                spec["draft_template"],
                facts or spec["query"],
                jurisdiction or "India",
            )
            steps.append({"id": "draft", "status": "done", "label": "Draft from template", "detail": "ok"})
        except Exception as exc:  # noqa: BLE001
            steps.append({"id": "draft", "status": "error", "label": "Draft", "detail": str(exc)})
    except Exception as exc:  # noqa: BLE001
        steps.append({"id": "draft", "status": "error", "label": "Draft", "detail": str(exc)})

    portals = portals_for(jurisdiction, kind=spec.get("portal_kind"))
    steps.append(
        {
            "id": "portals",
            "status": "done",
            "label": "Portal deep-links",
            "detail": "Deep-links only — not live e-filing",
            "data": portals[:10],
        }
    )
    steps.append(
        {
            "id": "pack",
            "status": "ready",
            "label": "Queue court pack",
            "detail": f"Suggested pack_type={spec['pack_type']} — build via Analysis → Court pack + HITL",
            "pack_type": spec["pack_type"],
        }
    )

    return {
        "procedure_id": procedure_id,
        "playbook_id": spec["playbook_id"],
        "steps": steps,
        "draft": draft,
        "corpus_hits": corpus,
        "pack_type": spec["pack_type"],
        "disclaimer": "Procedure agent MVP: drafts and checklists only. No automated court filing.",
    }


def list_procedures() -> list[dict[str, str]]:
    return [
        {"id": k, "title": k.replace("_", " ").title(), "pack_type": v["pack_type"]}
        for k, v in PROCEDURES.items()
    ]
