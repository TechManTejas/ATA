"""Official Indian portals + DLSA / legal-aid pathways."""

from __future__ import annotations

from typing import Any

STATE_PORTALS: dict[str, list[dict[str, str]]] = {
    "india": [
        {"name": "India Code", "url": "https://www.indiacode.nic.in/", "kind": "statute"},
        {"name": "Legislative Department", "url": "https://legislative.gov.in/", "kind": "statute"},
        {"name": "eGazette", "url": "https://egazette.gov.in/", "kind": "gazette"},
        {"name": "Supreme Court of India", "url": "https://www.sci.gov.in/", "kind": "court"},
        {"name": "NALSA / Legal Services", "url": "https://nalsa.gov.in/", "kind": "legal_aid"},
        {"name": "Department of Justice", "url": "https://doj.gov.in/", "kind": "justice"},
        {"name": "Shram Suvidha", "url": "https://shramsuvidha.gov.in/", "kind": "labour"},
        {"name": "National Consumer Helpline", "url": "https://consumerhelpline.gov.in/", "kind": "consumer"},
        {"name": "CCTNS / police (state portals vary)", "url": "https://digitalpolice.gov.in/", "kind": "police"},
    ],
    "maharashtra": [
        {"name": "Maharashtra Police", "url": "https://www.mahapolice.gov.in/", "kind": "police"},
        {"name": "MahaDLSA", "url": "https://legalservices.maharashtra.gov.in/", "kind": "legal_aid"},
        {"name": "Maharashtra Labour", "url": "https://www.mahaitlabour.gov.in/", "kind": "labour"},
    ],
    "delhi": [
        {"name": "Delhi Police", "url": "https://delhipolice.gov.in/", "kind": "police"},
        {"name": "DSLSA", "url": "https://dslsa.org/", "kind": "legal_aid"},
        {"name": "Delhi Labour", "url": "https://labour.delhi.gov.in/", "kind": "labour"},
    ],
    "karnataka": [
        {"name": "Karnataka Police", "url": "https://ksp.karnataka.gov.in/", "kind": "police"},
        {"name": "KSLSA", "url": "https://kslsa.kar.nic.in/", "kind": "legal_aid"},
    ],
    "tamil nadu": [
        {"name": "Tamil Nadu Police", "url": "https://eservices.tnpolice.gov.in/", "kind": "police"},
        {"name": "TNSLSA", "url": "https://www.tnsja.tn.gov.in/", "kind": "legal_aid"},
    ],
    "gujarat": [
        {"name": "Gujarat Police", "url": "https://gujaratpolice.gov.in/", "kind": "police"},
        {"name": "GSLSA", "url": "https://gujarathighcourt.nic.in/", "kind": "legal_aid"},
    ],
    "uttar pradesh": [
        {"name": "UP Police", "url": "https://uppolice.gov.in/", "kind": "police"},
        {"name": "UPSLSA", "url": "https://upslsa.up.gov.in/", "kind": "legal_aid"},
    ],
    "west bengal": [
        {"name": "Kolkata Police / WB Police", "url": "https://wbpolice.gov.in/", "kind": "police"},
        {"name": "WBSLSA", "url": "https://www.wbslsa.nic.in/", "kind": "legal_aid"},
    ],
}

DLSA_PATHWAY = {
    "title": "Free legal aid (NALSA / DLSA)",
    "eligibility": [
        "Income below state threshold (check local DLSA)",
        "Women, children, SC/ST, disabled persons, industrial workmen, and other eligible categories under Legal Services Authorities Act, 1987",
    ],
    "steps": [
        "Contact District Legal Services Authority (DLSA) at the District Court complex, or State Legal Services Authority (SLSA).",
        "Carry ID proof, income certificate (if required), and a short written problem statement.",
        "Ask for a panel advocate or mediation / Lok Adalat listing where suitable.",
        "National helpline / portal: NALSA — https://nalsa.gov.in/",
    ],
    "citations": ["Legal Services Authorities Act, 1987", "Art. 39A, Constitution of India"],
    "central_portals": [
        {"name": "NALSA", "url": "https://nalsa.gov.in/"},
        {"name": "Department of Justice — Legal Aid", "url": "https://doj.gov.in/"},
    ],
}


def portals_for(jurisdiction: str | None = None, *, kind: str | None = None) -> list[dict[str, str]]:
    key = (jurisdiction or "india").strip().lower()
    out = list(STATE_PORTALS.get("india", []))
    # fuzzy state match
    for state, items in STATE_PORTALS.items():
        if state == "india":
            continue
        if state in key or key in state:
            out.extend(items)
            break
    if kind:
        out = [p for p in out if p.get("kind") == kind]
    # de-dupe by url
    seen: set[str] = set()
    unique: list[dict[str, str]] = []
    for p in out:
        if p["url"] in seen:
            continue
        seen.add(p["url"])
        unique.append(p)
    return unique


def legal_aid_bundle(jurisdiction: str | None = None) -> dict[str, Any]:
    return {
        **DLSA_PATHWAY,
        "local_portals": portals_for(jurisdiction, kind="legal_aid"),
        "related_portals": portals_for(jurisdiction),
        "jurisdiction": jurisdiction or "India",
    }
