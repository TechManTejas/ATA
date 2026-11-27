"""Open-source speech endpoints.

TTS providers (in order):
1. Piper (local open-source neural TTS) when PIPER_BIN + PIPER_MODEL are set
2. JSON fallback instructing the client to use browser SpeechSynthesis
"""

from __future__ import annotations

import shutil
import subprocess
import tempfile
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

from app.api.deps import CurrentUser
from app.core.config import get_settings

router = APIRouter(prefix="/speech", tags=["speech"])


class TtsRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    language: str = "en"


@router.post("/tts")
async def synthesize(body: TtsRequest, user: CurrentUser):
    settings = get_settings()
    text = body.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Empty text")

    provider = (settings.speech_tts_provider or "browser").lower()
    if provider == "piper":
        audio = _piper_tts(text, settings)
        if audio:
            return FileResponse(audio, media_type="audio/wav", filename="speech.wav")

    return JSONResponse(
        {
            "provider": "browser",
            "engine": "SpeechSynthesis (open browser voices) / Piper when configured",
            "text": text,
            "language": body.language,
            "hint": "Set SPEECH_TTS_PROVIDER=piper with PIPER_BIN and PIPER_MODEL for local open-source neural TTS.",
        }
    )


def _piper_tts(text: str, settings) -> str | None:
    piper_bin = getattr(settings, "piper_bin", "") or ""
    piper_model = getattr(settings, "piper_model", "") or ""
    if not piper_bin or not piper_model:
        return None
    if not Path(piper_bin).exists() and not shutil.which(piper_bin):
        return None
    if not Path(piper_model).exists():
        return None

    out = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    out.close()
    try:
        proc = subprocess.run(
            [piper_bin, "--model", piper_model, "--output_file", out.name],
            input=text.encode("utf-8"),
            check=True,
            capture_output=True,
            timeout=60,
        )
        _ = proc
        return out.name
    except Exception:
        Path(out.name).unlink(missing_ok=True)
        return None
