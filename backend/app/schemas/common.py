from typing import Any, Optional

from pydantic import BaseModel


class ErrorResponse(BaseModel):
    detail: str
    code: Optional[str] = None
    meta: Optional[dict[str, Any]] = None


class HealthResponse(BaseModel):
    status: str
    app: str
    environment: str
    llm_provider_configured: bool
    missing_llm_keys: list[str] = []
    llm_message: str | None = None
    database: str = "unknown"
    redis: str = "unknown"
    data_region: str = "IN"
    encryption_at_rest: bool = False


SUPPORTED_LANGUAGES = [
    {"code": "en", "name": "English", "native": "English"},
    {"code": "hi", "name": "Hindi", "native": "हिन्दी"},
    {"code": "bn", "name": "Bengali", "native": "বাংলা"},
    {"code": "mr", "name": "Marathi", "native": "मराठी"},
    {"code": "ta", "name": "Tamil", "native": "தமிழ்"},
    {"code": "te", "name": "Telugu", "native": "తెలుగు"},
    {"code": "kn", "name": "Kannada", "native": "ಕನ್ನಡ"},
    {"code": "ml", "name": "Malayalam", "native": "മലയാളം"},
    {"code": "gu", "name": "Gujarati", "native": "ગુજરાતી"},
    {"code": "pa", "name": "Punjabi", "native": "ਪੰਜਾਬੀ"},
    {"code": "or", "name": "Odia", "native": "ଓଡ଼ିଆ"},
    {"code": "as", "name": "Assamese", "native": "অসমীয়া"},
    {"code": "ur", "name": "Urdu", "native": "اردو"},
]
