from __future__ import annotations

from typing import Any
from uuid import UUID

from app.models.audit import AuditLog


async def write_audit(
    db,
    *,
    user_id: UUID | None,
    action: str,
    resource_type: str | None = None,
    resource_id: str | None = None,
    meta: dict[str, Any] | None = None,
) -> None:
    db.add(
        AuditLog(
            user_id=user_id,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            meta=meta or {},
        )
    )
