from datetime import datetime
from typing import Any, Optional
from uuid import UUID

from pydantic import BaseModel, Field


VOICE_STATES = [
    "IDLE",
    "RECORDING",
    "TRANSCRIBING",
    "AWAITING_CONFIRMATION",
    "PROCESSING",
    "SPEAKING",
    "ERROR",
    "INTERRUPTED",
]


class VoiceSessionCreate(BaseModel):
    conversation_id: Optional[UUID] = None
    language: str = "en"
    consent_given: bool = False


class VoiceSessionOut(BaseModel):
    id: UUID
    conversation_id: Optional[UUID] = None
    state: str
    language: str
    transcript: Optional[str] = None
    confirmed_transcript: Optional[str] = None
    consent_given: bool
    meta: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class VoiceTransition(BaseModel):
    event: str = Field(description="start_recording|stop_recording|transcript_ready|confirm|reject|process|speak_done|interrupt|error|reset")
    transcript: Optional[str] = None
    error: Optional[str] = None


class VoiceConfirm(BaseModel):
    confirmed_transcript: str = Field(min_length=1)
