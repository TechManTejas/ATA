"""Speech provider interfaces. Concrete providers are selected via env config.

Wispr Flow is NOT integrated: no verified public API/SDK was confirmed for this build.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Optional

from app.core.config import get_settings


class STTProvider(ABC):
    @abstractmethod
    async def transcribe(self, audio_bytes: bytes, language: Optional[str] = None) -> str:
        raise NotImplementedError


class TTSProvider(ABC):
    @abstractmethod
    async def synthesize(self, text: str, language: Optional[str] = None) -> bytes:
        raise NotImplementedError


class BrowserDelegatedSTT(STTProvider):
    """Server acknowledges browser Web Speech / MediaRecorder clients."""

    async def transcribe(self, audio_bytes: bytes, language: Optional[str] = None) -> str:
        raise RuntimeError(
            "BrowserDelegatedSTT expects client-side transcription. "
            "Send transcript via voice session transition transcript_ready."
        )


class FasterWhisperSTT(STTProvider):
    async def transcribe(self, audio_bytes: bytes, language: Optional[str] = None) -> str:
        try:
            from faster_whisper import WhisperModel  # type: ignore
        except ImportError as e:
            raise RuntimeError(
                "faster-whisper is not installed. Install it or use SPEECH_STT_PROVIDER=web_speech."
            ) from e
        # Optional path — only used when dependency present
        import tempfile
        from pathlib import Path

        settings = get_settings()
        model = WhisperModel(settings.whisper_model_size)
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
            f.write(audio_bytes)
            path = Path(f.name)
        segments, _ = model.transcribe(str(path), language=language)
        text = " ".join(s.text.strip() for s in segments)
        path.unlink(missing_ok=True)
        return text.strip()


class BrowserDelegatedTTS(TTSProvider):
    async def synthesize(self, text: str, language: Optional[str] = None) -> bytes:
        raise RuntimeError("BrowserDelegatedTTS expects client-side speechSynthesis.")


class OpenAITTS(TTSProvider):
    async def synthesize(self, text: str, language: Optional[str] = None) -> bytes:
        settings = get_settings()
        if not settings.openai_api_key:
            raise RuntimeError("OPENAI_API_KEY required for OpenAI TTS")
        import httpx

        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.post(
                "https://api.openai.com/v1/audio/speech",
                headers={"Authorization": f"Bearer {settings.openai_api_key}"},
                json={
                    "model": "gpt-4o-mini-tts",
                    "voice": settings.openai_tts_voice,
                    "input": text,
                },
            )
            resp.raise_for_status()
            return resp.content


def get_stt_provider() -> STTProvider:
    settings = get_settings()
    if settings.speech_stt_provider == "faster_whisper":
        return FasterWhisperSTT()
    return BrowserDelegatedSTT()


def get_tts_provider() -> TTSProvider:
    settings = get_settings()
    if settings.speech_tts_provider == "openai":
        return OpenAITTS()
    return BrowserDelegatedTTS()
