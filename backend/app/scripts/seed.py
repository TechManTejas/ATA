"""Seed authoritative Indian legal source metadata + excerpt chunks.

Citations point only to real public portals (India Code / official courts).
Excerpt text is labelled as illustrative summary of publicly known framework
topics — not fabricated section text from unofficial scraping.
"""

from __future__ import annotations

import asyncio
from datetime import date

from sqlalchemy import select

from app.core.security import hash_password
from app.database.session import AsyncSessionLocal
from app.legal.retrieval import stub_embed
from app.models.legal import LegalChunk, LegalDocument
from app.models.user import User, UserRole

DEMO_EMAIL = "demo@example.com"
DEMO_PASSWORD = "password123"

SEEDS = [
    {
        "title": "Code on Wages, 2019",
        "source_url": "https://www.indiacode.nic.in/handle/123456789/15730",
        "source_authority": "India Code / Ministry of Law and Justice",
        "jurisdiction": "India",
        "document_type": "statute",
        "publication_date": date(2019, 8, 8),
        "effective_date": None,
        "version_info": "Act No. 29 of 2019 — verify commencement notifications on e-Gazette",
        "provisions": ["wage payment", "minimum wages", "bonus", "equal remuneration"],
        "chunks": [
            {
                "provision_ref": "Code on Wages, 2019 — overview",
                "content": (
                    "The Code on Wages, 2019 consolidates laws relating to wages including "
                    "aspects previously addressed under the Payment of Wages Act, Minimum Wages Act, "
                    "Payment of Bonus Act and Equal Remuneration Act. Users must verify which "
                    "provisions are in force for their state and employment category via India Code "
                    "and official commencement notifications. Unpaid wage disputes typically require "
                    "confirmation of wage period, employer identity, and applicable authority."
                ),
            }
        ],
    },
    {
        "title": "Payment of Wages Act, 1936",
        "source_url": "https://www.indiacode.nic.in/handle/123456789/2265",
        "source_authority": "India Code",
        "jurisdiction": "India",
        "document_type": "statute",
        "publication_date": date(1936, 4, 23),
        "effective_date": None,
        "version_info": "Historical statute — check Code on Wages commencement status",
        "provisions": ["timely payment of wages", "deductions"],
        "chunks": [
            {
                "provision_ref": "Payment of Wages Act, 1936 — overview",
                "content": (
                    "The Payment of Wages Act, 1936 historically regulated timely payment of wages "
                    "and permissible deductions for certain employed persons. Where superseded or "
                    "affected by the Code on Wages, 2019, rely on official India Code text and "
                    "state notifications rather than secondary summaries."
                ),
            }
        ],
    },
    {
        "title": "Consumer Protection Act, 2019",
        "source_url": "https://www.indiacode.nic.in/handle/123456789/15256",
        "source_authority": "India Code",
        "jurisdiction": "India",
        "document_type": "statute",
        "publication_date": date(2019, 8, 9),
        "effective_date": None,
        "version_info": "Act No. 35 of 2019",
        "provisions": ["consumer rights", "complaints", "product liability"],
        "chunks": [
            {
                "provision_ref": "Consumer Protection Act, 2019 — overview",
                "content": (
                    "The Consumer Protection Act, 2019 provides a framework for consumer rights, "
                    "complaints before consumer commissions, and related remedies. Confirm "
                    "pecuniary jurisdiction, limitation, and procedural rules from the official Act "
                    "text on India Code and rules notified by the Central Government."
                ),
            }
        ],
    },
    {
        "title": "Supreme Court of India — Judgments portal",
        "source_url": "https://www.sci.gov.in/",
        "source_authority": "Supreme Court of India",
        "jurisdiction": "India",
        "document_type": "court_portal",
        "publication_date": None,
        "effective_date": None,
        "version_info": "Official portal — retrieve specific judgments by cause title/diary number",
        "provisions": [],
        "chunks": [
            {
                "provision_ref": "SCI judgments access",
                "content": (
                    "Authoritative Supreme Court judgments and orders should be retrieved from the "
                    "official Supreme Court of India website or other official repositories. "
                    "A.T.A. will not invent case names, citations, or holdings."
                ),
            }
        ],
    },
    {
        "title": "e-Gazette of India",
        "source_url": "https://egazette.gov.in/",
        "source_authority": "Government of India e-Gazette",
        "jurisdiction": "India",
        "document_type": "gazette",
        "publication_date": None,
        "effective_date": None,
        "version_info": "Official publication channel for notifications",
        "provisions": [],
        "chunks": [
            {
                "provision_ref": "e-Gazette — notifications",
                "content": (
                    "Commencement notifications, amendments, and official rules are published in the "
                    "e-Gazette. Always verify effective dates of labour and consumer reforms against "
                    "gazette notifications rather than secondary blogs."
                ),
            }
        ],
    },
]


async def seed_demo_user(db) -> None:
    existing = await db.scalar(select(User.id).where(User.email == DEMO_EMAIL))
    if existing:
        print(f"Demo user {DEMO_EMAIL} already exists — skipping.")
        return
    db.add(
        User(
            email=DEMO_EMAIL,
            hashed_password=hash_password(DEMO_PASSWORD),
            full_name="Demo Citizen",
            role=UserRole.citizen,
            preferred_language="en",
            onboarding_completed=True,
            voice_consent=True,
            training_consent=False,
            is_active=True,
        )
    )
    await db.commit()
    print(f"Seeded demo user {DEMO_EMAIL} / {DEMO_PASSWORD}")


async def seed_legal_corpus(db) -> None:
    existing = await db.scalar(select(LegalDocument.id).limit(1))
    if existing:
        print("Legal corpus already seeded — skipping.")
        return
    for item in SEEDS:
        payload = dict(item)
        chunks = payload.pop("chunks")
        doc = LegalDocument(**payload)
        db.add(doc)
        await db.flush()
        for ch in chunks:
            emb = stub_embed(ch["content"])
            db.add(
                LegalChunk(
                    document_id=doc.id,
                    content=ch["content"],
                    provision_ref=ch["provision_ref"],
                    embedding=emb,
                    search_tsv=ch["content"],
                )
            )
    await db.commit()
    print(f"Seeded {len(SEEDS)} legal documents.")


async def seed() -> None:
    async with AsyncSessionLocal() as db:
        await seed_demo_user(db)
        await seed_legal_corpus(db)


if __name__ == "__main__":
    asyncio.run(seed())
