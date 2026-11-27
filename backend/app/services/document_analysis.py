from __future__ import annotations

from io import BytesIO
from typing import Any

from app.services.llm import get_llm


def extract_pdf_text(data: bytes) -> str:
    try:
        from pypdf import PdfReader
    except ImportError:
        return ""
    reader = PdfReader(BytesIO(data))
    parts: list[str] = []
    for page in reader.pages[:50]:
        try:
            parts.append(page.extract_text() or "")
        except Exception:
            continue
    return "\n".join(parts).strip()


async def analyze_pdf_bytes(text: str) -> dict[str, Any]:
    if not text:
        return {
            "summary": "No extractable text found in PDF.",
            "provisions": [],
            "is_ai_analysis": True,
            "source_material_excerpt": "",
            "disclaimer": "AI analysis is separate from source text. Verify against the original PDF.",
        }
    excerpt = text[:3000]
    llm = get_llm()
    summary = await llm.complete(
        [
            {
                "role": "system",
                "content": (
                    "Summarize this legal PDF excerpt for research. "
                    "Do not invent section numbers that are not present. "
                    "Label analysis as AI-generated."
                ),
            },
            {"role": "user", "content": excerpt},
        ],
        mode="professional",
    )
    return {
        "summary": summary,
        "provisions": [],
        "is_ai_analysis": True,
        "source_material_excerpt": excerpt[:1000],
        "disclaimer": "AI analysis is distinct from retrieved/uploaded source material. Verify all citations.",
    }
