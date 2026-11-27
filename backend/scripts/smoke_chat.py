"""End-to-end smoke test: login, chat, verify grounded answer + title. Run inside the api container."""

import asyncio
import sys

import httpx

BASE = "http://localhost:8000/api"
QUESTION = sys.argv[1] if len(sys.argv) > 1 else (
    "I live in Pune, Maharashtra. I am a private employee and my employer has not paid my salary for 2 months. What can I do?"
)


async def main() -> None:
    async with httpx.AsyncClient(timeout=120) as client:
        tok = (await client.post(f"{BASE}/auth/login", json={"email": "demo@example.com", "password": "password123"})).json()
        headers = {"Authorization": f"Bearer {tok['access_token']}"}
        conv = (
            await client.post(f"{BASE}/conversations", json={"mode": "citizen", "language": "en", "title": "A.T.A. conversation"}, headers=headers)
        ).json()
        reply = (
            await client.post(f"{BASE}/conversations/{conv['id']}/messages", json={"content": QUESTION, "language": "en"}, headers=headers)
        ).json()
        detail = (await client.get(f"{BASE}/conversations/{conv['id']}", headers=headers)).json()
        print("TITLE:", detail.get("title"))
        print("LANG:", reply.get("language"), "| KIND:", (reply.get("structured") or {}).get("kind"))
        print("CITATIONS:", len(reply.get("citations") or []))
        for c in (reply.get("citations") or [])[:4]:
            print("  -", c.get("title"), "|", (c.get("source_url") or "")[:80])
        print("---\n" + (reply.get("content") or "")[:900])
        details = (reply.get("structured") or {}).get("details") or ""
        print(f"--- DETAILS ({len(details)} chars)\n" + details[:600])


asyncio.run(main())
