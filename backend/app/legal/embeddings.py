"""Real 384-d embeddings with deterministic fallback for CI / no-key envs."""

from __future__ import annotations

import hashlib
import logging
import math
from typing import Optional

from app.core.config import get_settings

logger = logging.getLogger(__name__)
EMBED_DIM = 384


def stub_embed(text_value: str, dim: int = EMBED_DIM) -> list[float]:
    """Deterministic pseudo-embedding when no API key is available."""
    digest = hashlib.sha256(text_value.encode("utf-8")).digest()
    vals: list[float] = []
    seed = digest
    while len(vals) < dim:
        for b in seed:
            vals.append((b / 255.0) * 2 - 1)
            if len(vals) >= dim:
                break
        seed = hashlib.sha256(seed).digest()
    norm = math.sqrt(sum(v * v for v in vals)) or 1.0
    return [v / norm for v in vals]


def _project_to_dim(vec: list[float], dim: int = EMBED_DIM) -> list[float]:
    if len(vec) == dim:
        out = vec
    elif len(vec) > dim:
        # average-pool contiguous blocks
        block = len(vec) / dim
        out = []
        for i in range(dim):
            start = int(i * block)
            end = int((i + 1) * block)
            chunk = vec[start:end] or [0.0]
            out.append(sum(chunk) / len(chunk))
    else:
        out = vec + [0.0] * (dim - len(vec))
    norm = math.sqrt(sum(v * v for v in out)) or 1.0
    return [v / norm for v in out]


def _gemini_embed(text_value: str) -> Optional[list[float]]:
    settings = get_settings()
    key = settings.resolved_gemini_key
    if not key:
        return None
    try:
        import google.generativeai as genai

        genai.configure(api_key=key)
        result = genai.embed_content(
            model="models/text-embedding-004",
            content=text_value[:8000],
            task_type="retrieval_document",
        )
        values = result.get("embedding") if isinstance(result, dict) else getattr(result, "embedding", None)
        if not values:
            return None
        return _project_to_dim(list(values), EMBED_DIM)
    except Exception as exc:  # noqa: BLE001
        logger.warning("gemini_embed_failed: %s", exc)
        return None


def embed_text(text_value: str, *, dim: int = EMBED_DIM) -> list[float]:
    """Prefer Gemini embeddings; fall back to stub for local/CI."""
    text_value = (text_value or "").strip()
    if not text_value:
        return stub_embed("", dim)
    real = _gemini_embed(text_value)
    if real is not None:
        return real
    return stub_embed(text_value, dim)


async def embed_text_async(text_value: str, *, dim: int = EMBED_DIM) -> list[float]:
    """Async wrapper — Gemini SDK is sync; run in default executor if needed later."""
    return embed_text(text_value, dim=dim)
