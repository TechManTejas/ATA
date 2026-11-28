"""Smoke: create case, upload tiny PNG, list analysis, start talk."""

import asyncio
import struct
import zlib

import httpx

BASE = "http://localhost:8000/api"


def tiny_png() -> bytes:
    """1x1 maroon PNG without Pillow."""

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0)
    raw = zlib.compress(b"\x00\x80\x18\x28")
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", raw) + chunk(b"IEND", b"")


async def main() -> None:
    async with httpx.AsyncClient(timeout=180) as client:
        tok = (
            await client.post(f"{BASE}/auth/login", json={"email": "demo@example.com", "password": "password123"})
        ).json()
        headers = {"Authorization": f"Bearer {tok['access_token']}"}
        case = (
            await client.post(
                f"{BASE}/cases",
                json={"title": "FIR refused — smoke test", "jurisdiction": "Maharashtra"},
                headers=headers,
            )
        ).json()
        print("CASE:", case["id"], case["title"])

        files = {"file": ("evidence.png", tiny_png(), "image/png")}
        data = {"doc_kind": "evidence"}
        doc = (
            await client.post(f"{BASE}/cases/{case['id']}/documents", headers=headers, files=files, data=data)
        ).json()
        print("DOC:", doc.get("filename"), doc.get("content_type"))
        analysis = doc.get("analysis") or {}
        print("SUMMARY:", (analysis.get("summary") or "")[:220])
        print("PROVISIONS:", len(analysis.get("provisions") or []))
        print("ARTICLES:", len(analysis.get("articles") or []))

        detail = (await client.get(f"{BASE}/cases/{case['id']}", headers=headers)).json()
        print("ROLLUP provisions:", len((detail.get("rollup") or {}).get("provisions") or []))

        talk = (await client.post(f"{BASE}/cases/{case['id']}/talk", headers=headers)).json()
        print("TALK:", talk["conversation_id"], "case=", talk["case_id"])


asyncio.run(main())
