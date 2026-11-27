"""Replay a multi-turn conversation against the running API. Run inside the api container."""

import asyncio
import sys

import httpx

BASE = "http://localhost:8000/api"
TURNS = sys.argv[1:] or [
    "Isne meri FIR refuse kar diya mujhe kya karna chaahiye Mein kya kar sakta Hoon aage.",
    "महाराष्ट्र से हूँ।",
    "कैन यू प्लीज़ कन्वर्ट दिस इंटू इंग्लिश सो आई कुड अंडरस्टैंड इट प्रिटी मच बेटर।",
]


async def main() -> None:
    async with httpx.AsyncClient(timeout=120) as client:
        tok = (await client.post(f"{BASE}/auth/login", json={"email": "demo@example.com", "password": "password123"})).json()
        headers = {"Authorization": f"Bearer {tok['access_token']}"}
        conv = (await client.post(f"{BASE}/conversations", json={"mode": "citizen", "language": "en"}, headers=headers)).json()
        for text in TURNS:
            reply = (
                await client.post(f"{BASE}/conversations/{conv['id']}/messages", json={"content": text}, headers=headers)
            ).json()
            st = reply.get("structured") or {}
            print(f"\n>>> {text}\n[{reply.get('language')} | {st.get('kind')} | {len(reply.get('citations') or [])} sources | details={bool(st.get('details'))}]")
            print((reply.get("content") or "")[:700])


asyncio.run(main())
