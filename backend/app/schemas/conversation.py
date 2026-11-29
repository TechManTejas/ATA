from datetime import datetime
from typing import Any, Optional
from uuid import UUID

from pydantic import BaseModel, Field

from app.models.conversation import ConversationMode, MessageRole


class ConversationCreate(BaseModel):
    mode: ConversationMode
    title: Optional[str] = None
    language: str = "en"
    case_id: Optional[UUID] = None


class ConversationOut(BaseModel):
    id: UUID
    mode: ConversationMode
    title: str
    language: str
    jurisdiction: Optional[str] = None
    case_id: Optional[UUID] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class MessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=20000)
    language: Optional[str] = None


class MessageOut(BaseModel):
    id: UUID
    role: MessageRole
    content: str
    language: Optional[str] = None
    structured: dict[str, Any] = Field(default_factory=dict)
    citations: list[Any] = Field(default_factory=list)
    created_at: datetime

    model_config = {"from_attributes": True}


class ConversationDetail(ConversationOut):
    messages: list[MessageOut] = Field(default_factory=list)


class PaginatedConversations(BaseModel):
    items: list[ConversationOut]
    total: int
    page: int
    page_size: int
