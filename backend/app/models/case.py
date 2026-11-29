import enum
import uuid
from datetime import datetime
from typing import Any, Optional

from sqlalchemy import DateTime, Enum, ForeignKey, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


class CaseStatus(str, enum.Enum):
    open = "open"
    archived = "archived"


class Case(Base):
    __tablename__ = "cases"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), index=True)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    status: Mapped[CaseStatus] = mapped_column(Enum(CaseStatus), default=CaseStatus.open, nullable=False)
    jurisdiction: Mapped[Optional[str]] = mapped_column(String(100))
    summary: Mapped[Optional[str]] = mapped_column(Text)
    strategy: Mapped[Optional[str]] = mapped_column(Text)
    data_region: Mapped[str] = mapped_column(String(8), default="IN", nullable=False)
    meta: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))

    user = relationship("User", back_populates="cases")
    folders = relationship(
        "CaseFolder",
        back_populates="case",
        cascade="all, delete-orphan",
        order_by="CaseFolder.name",
    )
    documents = relationship(
        "UploadedDocument",
        back_populates="case",
        cascade="all, delete-orphan",
        order_by="UploadedDocument.created_at.desc()",
    )
    conversations = relationship("Conversation", back_populates="case")
    parties = relationship(
        "CaseParty",
        back_populates="case",
        cascade="all, delete-orphan",
        order_by="CaseParty.created_at",
    )
    issues = relationship(
        "CaseIssue",
        back_populates="case",
        cascade="all, delete-orphan",
        order_by="CaseIssue.created_at",
    )
    exhibits = relationship(
        "CaseExhibit",
        back_populates="case",
        cascade="all, delete-orphan",
        order_by="CaseExhibit.binder_order",
    )
    timeline_events = relationship(
        "CaseTimelineEvent",
        back_populates="case",
        cascade="all, delete-orphan",
        order_by="CaseTimelineEvent.event_date",
    )
    shares = relationship(
        "CaseShare",
        back_populates="case",
        cascade="all, delete-orphan",
    )


class CaseFolder(Base):
    __tablename__ = "case_folders"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    case_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("cases.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    parent_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("case_folders.id", ondelete="CASCADE"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    case = relationship("Case", back_populates="folders")
    documents = relationship("UploadedDocument", back_populates="folder")
