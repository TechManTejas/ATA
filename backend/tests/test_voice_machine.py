from types import SimpleNamespace

import pytest

from app.speech.state_machine import apply_transition


def test_happy_path_voice_states():
    session = SimpleNamespace(state="IDLE", transcript=None, meta={})
    assert apply_transition(session, "start_recording") == "RECORDING"
    assert apply_transition(session, "stop_recording") == "TRANSCRIBING"
    assert apply_transition(session, "transcript_ready", transcript="hello") == "AWAITING_CONFIRMATION"
    assert session.transcript == "hello"
    assert apply_transition(session, "confirm") == "PROCESSING"
    assert apply_transition(session, "speak") == "SPEAKING"
    assert apply_transition(session, "speak_done") == "IDLE"


def test_invalid_transition():
    session = SimpleNamespace(state="IDLE", transcript=None, meta={})
    with pytest.raises(ValueError):
        apply_transition(session, "confirm")


def test_interrupt_to_idle():
    session = SimpleNamespace(state="SPEAKING", transcript=None, meta={})
    assert apply_transition(session, "interrupt") == "INTERRUPTED"
    assert apply_transition(session, "reset") == "IDLE"
