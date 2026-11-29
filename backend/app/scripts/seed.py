"""Seed demo user + curated primary-law corpus / map / treatment graph."""

from __future__ import annotations

import asyncio

from sqlalchemy import select

from app.core.security import hash_password
from app.database.session import AsyncSessionLocal
from app.models.user import User, UserRole
from app.scripts.ingest_statutes import ingest

DEMO_EMAIL = "demo@example.com"
DEMO_PASSWORD = "password123"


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


async def seed() -> None:
    async with AsyncSessionLocal() as db:
        await seed_demo_user(db)
    await ingest()


if __name__ == "__main__":
    asyncio.run(seed())
