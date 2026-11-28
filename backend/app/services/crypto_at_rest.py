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
    # Accept a Fernet key, or derive one from any passphrase.
    try:
        return Fernet(raw.encode("utf-8") if isinstance(raw, str) else raw)
    except Exception:
        digest = hashlib.sha256(raw.encode("utf-8")).digest()
        return Fernet(base64.urlsafe_b64encode(digest))


def encryption_enabled() -> bool:
    return _fernet() is not None


def encrypt_bytes(data: bytes) -> bytes:
    f = _fernet()
    if not f or not data:
        return data
    return _PREFIX.encode() + f.encrypt(data)


def decrypt_bytes(data: bytes) -> bytes:
    f = _fernet()
    if not f or not data:
        return data
    if not data.startswith(_PREFIX.encode()):
        return data
    return f.decrypt(data[len(_PREFIX) :])


def encrypt_text(text: str | None) -> str | None:
    if text is None:
        return None
    if not text or not encryption_enabled():
        return text
    if text.startswith(_PREFIX):
        return text
    return encrypt_bytes(text.encode("utf-8")).decode("ascii")


def decrypt_text(text: str | None) -> str | None:
    if text is None:
        return None
    if not text.startswith(_PREFIX) or not encryption_enabled():
        return text
    return decrypt_bytes(text.encode("ascii")).decode("utf-8")
