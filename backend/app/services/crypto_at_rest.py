"""Application-layer encryption at rest for uploads and sensitive text."""

from __future__ import annotations

import base64
import hashlib
from functools import lru_cache

from app.core.config import get_settings

_PREFIX = "ata1:"


@lru_cache
def _fernet():
    settings = get_settings()
    raw = (settings.data_encryption_key or "").strip()
    if not raw:
        return None
    try:
        from cryptography.fernet import Fernet
    except ImportError:
        return None
    try:
        return Fernet(raw.encode("utf-8") if isinstance(raw, str) else raw)
    except Exception:
        digest = hashlib.sha256(raw.encode("utf-8")).digest()
        return Fernet(base64.urlsafe_b64encode(digest))


def encryption_enabled() -> bool:
    return _fernet() is not None


def require_encryption_or_warn() -> None:
    """In non-development, encryption key must be set."""
    settings = get_settings()
    if settings.environment in ("development", "test", "dev"):
        return
    if not encryption_enabled():
        raise RuntimeError(
            "DATA_ENCRYPTION_KEY / ATA_DATA_ENCRYPTION_KEY required when ENVIRONMENT is not development"
        )


def encrypt_bytes(data: bytes) -> bytes:
    require_encryption_or_warn()
    f = _fernet()
    if not f or not data:
        return data
    return _PREFIX.encode() + f.encrypt(data)


def decrypt_bytes(data: bytes) -> bytes:
    if not data:
        return data
    if not data.startswith(_PREFIX.encode()):
        return data
    f = _fernet()
    if not f:
        raise ValueError(
            "Encrypted data present but DATA_ENCRYPTION_KEY is not configured; cannot decrypt"
        )
    return f.decrypt(data[len(_PREFIX) :])


def encrypt_text(text: str | None) -> str | None:
    if text is None:
        return None
    if not text:
        return text
    require_encryption_or_warn()
    if not encryption_enabled():
        return text
    if text.startswith(_PREFIX):
        return text
    return encrypt_bytes(text.encode("utf-8")).decode("ascii")


def decrypt_text(text: str | None) -> str | None:
    if text is None:
        return None
    if not text.startswith(_PREFIX):
        return text
    if not encryption_enabled():
        raise ValueError(
            "Encrypted text present but DATA_ENCRYPTION_KEY is not configured; cannot decrypt"
        )
    return decrypt_bytes(text.encode("ascii")).decode("utf-8")


def plain_document_text(doc) -> str:
    """Decrypt extracted_text (and analysis fallback) for a document row."""
    try:
        plain = decrypt_text(getattr(doc, "extracted_text", None)) or ""
    except ValueError:
        plain = ""
    if plain:
        return plain
    analysis = getattr(doc, "analysis", None) or {}
    if isinstance(analysis, dict):
        return str(analysis.get("extracted_text") or analysis.get("summary") or "")
    return ""
