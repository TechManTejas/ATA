"""Voice interaction state machine.

IDLE → RECORDING → TRANSCRIBING → AWAITING_CONFIRMATION → PROCESSING → SPEAKING → IDLE
Also: ERROR, INTERRUPTED
"""

from __future__ import annotations

from typing import Optional

TRANSITIONS: dict[str, dict[str, str]] = {
    "IDLE": {
        "start_recording": "RECORDING",
        "error": "ERROR",
        "reset": "IDLE",
    },
    "RECORDING": {
        "stop_recording": "TRANSCRIBING",
        "interrupt": "INTERRUPTED",
        "error": "ERROR",
        "reset": "IDLE",
    },
    "TRANSCRIBING": {
        "transcript_ready": "AWAITING_CONFIRMATION",
        "error": "ERROR",
        "interrupt": "INTERRUPTED",
        "reset": "IDLE",
    },
    "AWAITING_CONFIRMATION": {
        "confirm": "PROCESSING",
        "reject": "RECORDING",
        "interrupt": "INTERRUPTED",
        "error": "ERROR",
        "reset": "IDLE",
    },
    "PROCESSING": {
        "speak": "SPEAKING",
        "process_done_text_only": "IDLE",
        "error": "ERROR",
        "interrupt": "INTERRUPTED",
        "reset": "IDLE",
    },
    "SPEAKING": {
        "speak_done": "IDLE",
        "interrupt": "INTERRUPTED",
        "error": "ERROR",
        "reset": "IDLE",
    },
    "ERROR": {
        "reset": "IDLE",
        "start_recording": "RECORDING",
    },
    "INTERRUPTED": {
        "reset": "IDLE",
        "start_recording": "RECORDING",
    },
}


def apply_transition(session, event: str, *, transcript: Optional[str] = None, error: Optional[str] = None) -> str:
    current = session.state or "IDLE"
    table = TRANSITIONS.get(current, {})
    # Allow confirm event aliasing to processing path
    if event == "confirm" and current == "AWAITING_CONFIRMATION":
        nxt = "PROCESSING"
    elif event == "process" and current == "PROCESSING":
        nxt = "SPEAKING"
    else:
        nxt = table.get(event)
    if not nxt:
        raise ValueError(f"Invalid transition: {current} --{event}--> ?")

    if event == "transcript_ready" and transcript is not None:
        session.transcript = transcript
    if error:
        meta = dict(session.meta or {})
        meta["last_error"] = error
        session.meta = meta
    if event == "interrupt":
        meta = dict(session.meta or {})
        meta["interrupted_from"] = current
        session.meta = meta

    session.state = nxt
    return nxt
