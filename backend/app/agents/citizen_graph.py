"""Citizen legal workflow with multilingual oscillation and progressive clarification."""

from __future__ import annotations

import re
from typing import Any, TypedDict

from app.core.logging import get_logger
from app.legal.retrieval import search_chunks_for_query
from app.services.llm import StubLLMProvider, get_llm

logger = get_logger("citizen_graph")

# Unique scripts (Devanagari / Bengali–Assamese handled separately)
SCRIPT_LANG = [
    ("gu", r"[\u0A80-\u0AFF]"),
    ("pa", r"[\u0A00-\u0A7F]"),
    ("or", r"[\u0B00-\u0B7F]"),
    ("ta", r"[\u0B80-\u0BFF]"),
    ("te", r"[\u0C00-\u0C7F]"),
    ("kn", r"[\u0C80-\u0CFF]"),
    ("ml", r"[\u0D00-\u0D7F]"),
    ("ur", r"[\u0600-\u06FF]"),
]
BENGALI_ASSAMESE = re.compile(r"[\u0980-\u09FF]")

DEVANAGARI = re.compile(r"[\u0900-\u097F]")
# Marathi-leaning Devanagari / words (vs Hindi है/मेरा)
MARATHI_DEV = re.compile(
    r"माझे|मला|आहे|आहोत|करतो|करते|केली|केले|आता|इथे|पेमेंट|एम्प्लॉयर|पगार|नाही\s*केली|अडकलो|मी\s"
)
HINDI_DEV = re.compile(r"मेरा|मेरी|मुझे|नहीं|है\b|हूँ|क्या|वेतन|पैसे")

HINGLISH_MARKERS = re.compile(
    r"\b(nahi|nahin|mera|meri|mere|aap|hai|hain|kya|paisa|tankhwah|mujhe|abhi|tak|kaam|karna)\b",
    re.IGNORECASE,
)
# Strong Marathi-only / Marathi-leaning Latin tokens (beat shared "nahi")
MARATHI_STRONG = re.compile(
    r"\b(maza|maze|majha|majhe|majhya|mala|malo|ahe|aahe|aahot|khele|kele|kelay|"
    r"nahi\s*khele|nahi\s*dile|pagar|thakbaki|mi\s+aahe)\b",
    re.IGNORECASE,
)
# Place names must NOT be Marathi markers — "Pune/Maharashtra" is used in English too
MARATHI_LATIN = re.compile(
    r"\b(maza|maze|majha|majhe|majhya|mala|malo|ahe|aahe|aahot|khele|kele|kelay|"
    r"pagar|thakbaki|employee\s+nahi)\b",
    re.IGNORECASE,
)
ENGLISH_MARKERS = re.compile(
    r"\b(i|i'm|am|are|is|want|my|me|employer|pay|money|salary|please|help|not|"
    r"paid|wages|state|city|police|rights|bribe|bribes|what|can|how|the|in|"
    r"hello|stopped|fight|against|full[- ]?time|contract|employee)\b",
    re.IGNORECASE,
)

# Short place-only replies — keep prior language only when truly ambiguous
WEAK_UTTERANCE = re.compile(
    r"^[\sA-Za-z0-9\u0900-\u097F,.\-]*(pune|mumbai|delhi|bangalore|bengaluru|hyderabad|chennai|"
    r"maharashtra|karnataka|gujarat|punjab|bihar|rajasthan|haryana|noida|gurgaon|"
    r"महाराष्ट्र|पुणे|मुंबई|दिल्ली|"
    r"rashtrapati|desh|state|city|kaam|karte|hai|में|तो)[\sA-Za-z0-9\u0900-\u097F,.\-]*$",
    re.IGNORECASE,
)

INDIC_LANGS = {"mr", "hi", "bn", "ta", "te", "kn", "ml", "gu", "pa", "or", "as", "ur"}
INDIC_SCRIPT = re.compile(r"[\u0900-\u097F\u0980-\u09FF\u0A00-\u0D7F\u0600-\u06FF]")

# Language names in Latin, Devanagari (incl. transliterated speech-to-text) and native script
LANG_NAME_PATTERNS: list[tuple[str, str]] = [
    ("en", r"\benglish\b|\bangrezi\b|\bangreji\b|\bangrezee\b|इंग्लिश|इंग्लीश|अंग्रेज़ी|अंग्रेजी|इंग्रजी"),
    ("hi", r"\bhindi\b|हिंदी|हिन्दी"),
    ("mr", r"\bmarathi\b|मराठी"),
    ("bn", r"\bbengali\b|\bbangla\b|बंगाली|বাংলা"),
    ("ta", r"\btamil\b|தமிழ்|तमिल"),
    ("te", r"\btelugu\b|తెలుగు|तेलुगु"),
    ("kn", r"\bkannada\b|ಕನ್ನಡ|कन्नड़|कन्नड"),
    ("ml", r"\bmalayalam\b|മലയാളം|मलयालम"),
    ("gu", r"\bgujarati\b|ગુજરાતી|गुजराती"),
    ("pa", r"\bpunjabi\b|ਪੰਜਾਬੀ|पंजाबी"),
    ("or", r"\bodia\b|\boriya\b|ଓଡ଼ିଆ|ओड़िया|उड़िया"),
    ("as", r"\bassamese\b|অসমীয়া|असमिया"),
    ("ur", r"\burdu\b|اردو|उर्दू"),
]
# Word right before / after the language name that marks it as a request ("in English", "हिंदी में")
LANG_CUE_BEFORE = re.compile(r"(?:\b(?:in|into|to)|इन|इंटू|टू)\s*$", re.IGNORECASE)
LANG_CUE_AFTER = re.compile(
    r"^\s*(?:(?:me|mein|mai|mei|madhe|madhye|mdhe|language|bhasha|please|pls)\b|में|मे|मध्ये|मधे|भाषा|लैंग्वेज|प्लीज)",
    re.IGNORECASE,
)
LANG_CUE_ANYWHERE = re.compile(r"\b(translate|convert)\b|ट्रांसलेट|कन्वर्ट|अनुवाद|भाषांतर", re.IGNORECASE)
TRANSLATE_CUE = re.compile(
    r"\b(this|it|that|above|answer|text|convert|translate|same|again|ye|yeh|ise|isko|isse|he|hech)\b|"
    r"ये|यह|इसे|इसको|दिस|इट|टेक्स्ट|कन्वर्ट|ट्रांसलेट|हे\b|उत्तर|जवाब",
    re.IGNORECASE,
)

STATE_PATTERNS = [
    (r"\bmaharashtra\b|\bpune\b|\bmumbai\b|\bमहाराष्ट्र\b|\bपुणे\b|\bमुंबई\b", "Maharashtra"),
    (r"\bkarnataka\b|\bbengaluru\b|\bbangalore\b|\bकर्नाटक\b", "Karnataka"),
    (r"\bdelhi\b|\bncr\b|\bदिल्ली\b", "Delhi"),
    (r"\btamil\s*nadu\b|\bchennai\b|\bतमिल\b", "Tamil Nadu"),
    (r"\btelangana\b|\bhyderabad\b|\bतेलंगाना\b", "Telangana"),
    (r"\bgujarat\b|\bahmedabad\b|\bगुजरात\b", "Gujarat"),
    (r"\bwest\s*bengal\b|\bkolkata\b|\bबंगाल\b", "West Bengal"),
    (r"\bpunjab\b|\bchandigarh\b|\bपंजाब\b", "Punjab"),
    (r"\buttar\s*pradesh\b|\blacknow\b|\bnoida\b|\bउत्तर\s*प्रदेश\b", "Uttar Pradesh"),
    (r"\brajasthan\b|\bjaipur\b|\bराजस्थान\b", "Rajasthan"),
    (r"\bbihar\b|\bpatna\b|\bबिहार\b", "Bihar"),
    (r"\bmadhya\s*pradesh\b|\bbhopal\b|\bमध्य\s*प्रदेश\b", "Madhya Pradesh"),
    (r"\bharyana\b|\bgurgaon\b|\bgurugram\b|\bहरियाणा\b", "Haryana"),
]

_HINDI_NUM = {
    "ek": 1,
    "do": 2,
    "teen": 3,
    "char": 4,
    "chaar": 4,
    "panch": 5,
    "chhe": 6,
    "saat": 7,
    "aath": 8,
    "nau": 9,
    "das": 10,
}


class CitizenState(TypedDict, total=False):
    user_text: str
    language: str
    intent: str
    facts: dict[str, Any]
    jurisdiction: str | None
    missing_fields: list[str]
    clarification: str | None
    sources: list[dict[str, Any]]
    answer: str
    details: str | None
    validated: bool
    uncertainty: str | None


def detect_language(text: str, fallback: str = "en") -> str:
    """Detect language of *this* utterance for oscillation across turns."""
    if not text or not text.strip():
        return fallback

    # Devanagari: prefer Marathi markers over Hindi
    if DEVANAGARI.search(text):
        mr = len(MARATHI_DEV.findall(text))
        hi = len(HINDI_DEV.findall(text))
        if mr > hi:
            return "mr"
        if hi > mr:
            return "hi"
        # Shared Devanagari with no clear winner — keep prior if Indic
        if fallback in {"mr", "hi"}:
            return fallback
        return "hi"

    if BENGALI_ASSAMESE.search(text):
        return "as" if re.search(r"[ৰৱ]", text) else "bn"

    for code, pattern in SCRIPT_LANG:
        if re.search(pattern, text):
            return code

    # Any strong Marathi cue wins over shared Hinglish "nahi"/"hai"
    if MARATHI_STRONG.search(text):
        return "mr"

    mr_lat = len(MARATHI_LATIN.findall(text))
    en_hits = len(ENGLISH_MARKERS.findall(text))
    hi_hits = len(HINGLISH_MARKERS.findall(text))

    if mr_lat >= 1 and mr_lat >= hi_hits:
        return "mr"
    if en_hits >= 2 and en_hits > hi_hits and mr_lat == 0:
        return "en"
    if hi_hits >= 2 and hi_hits > mr_lat:
        return "hi"
    if en_hits > 0 and hi_hits == 0 and mr_lat == 0:
        return "en"
    if mr_lat > 0:
        return "mr"
    if hi_hits > 0:
        return "hi"
    return fallback


def is_clear_english(text: str) -> bool:
    """Latin text with English signal and no Indic script / Marathi-strong cues."""
    if not text or not text.strip():
        return False
    if INDIC_SCRIPT.search(text):
        return False
    if MARATHI_STRONG.search(text):
        return False
    if HINGLISH_MARKERS.search(text) and len(ENGLISH_MARKERS.findall(text)) < 2:
        return False
    en_hits = len(ENGLISH_MARKERS.findall(text))
    return en_hits >= 1 and bool(re.search(r"[A-Za-z]", text))


def is_weak_place_reply(text: str) -> bool:
    t = (text or "").strip()
    if not t or len(t) > 80:
        return False
    return bool(WEAK_UTTERANCE.match(t))


def resolve_reply_language(user_text: str, language_hint: str = "en") -> str:
    """Oscillate on clear language shifts; sticky hint only for ambiguous place replies."""
    hint = (language_hint or "en")[:2]
    if MARATHI_STRONG.search(user_text):
        return "mr"
    # Clear English always wins — never sticky-keep prior Marathi/Hindi
    if is_clear_english(user_text):
        return "en"
    detected = detect_language(user_text, hint)
    # Clear detection that differs from hint wins (script / strong markers)
    if detected != hint and (
        INDIC_SCRIPT.search(user_text)
        or MARATHI_STRONG.search(user_text)
        or detected == "en"
    ):
        return detected
    # Ambiguous short place reply → keep prior language
    if hint in INDIC_LANGS and is_weak_place_reply(user_text) and not is_clear_english(user_text):
        if not INDIC_SCRIPT.search(user_text) or (
            DEVANAGARI.search(user_text) and not MARATHI_DEV.search(user_text) and not HINDI_DEV.search(user_text)
        ):
            # Pure place names in Latin or bare Devanagari place words
            if is_weak_place_reply(user_text):
                return hint
    return detected


def requested_language(text: str) -> str | None:
    """Language the user explicitly asks for ("in English", "इंग्लिश में दीजिए"), else None."""
    t = (text or "").strip()
    if not t:
        return None
    anywhere = bool(LANG_CUE_ANYWHERE.search(t))
    best: tuple[int, str] | None = None
    for code, pattern in LANG_NAME_PATTERNS:
        for m in re.finditer(pattern, t, re.IGNORECASE):
            if not (
                anywhere
                or LANG_CUE_BEFORE.search(t[: m.start()])
                or LANG_CUE_AFTER.search(t[m.end() :])
            ):
                continue
            # Last-mentioned language wins: "convert this Hindi into English" → en
            if best is None or m.start() > best[0]:
                best = (m.start(), code)
    return best[1] if best else None


def is_translation_request(text: str) -> bool:
    """A follow-up that only asks to restate the previous answer in another language."""
    if not requested_language(text):
        return False
    words = len((text or "").split())
    return words <= 15 or (words <= 30 and bool(TRANSLATE_CUE.search(text)))


def is_roman_script(text: str) -> bool:
    t = text or ""
    return bool(re.search(r"[A-Za-z]", t)) and not INDIC_SCRIPT.search(t)


def clear_language_from_texts(texts: list[str], fallback: str = "en") -> str:
    """Most recent *clear* user utterance wins; skip weak place-only lines."""
    fallback = (fallback or "en")[:2]
    for text in reversed(texts or []):
        t = (text or "").strip()
        if not t:
            continue
        asked = requested_language(t)
        if asked:
            return asked
        if is_weak_place_reply(t) and not is_clear_english(t) and not INDIC_SCRIPT.search(t):
            continue
        if is_clear_english(t):
            return "en"
        if MARATHI_STRONG.search(t) or (DEVANAGARI.search(t) and len(MARATHI_DEV.findall(t)) > len(HINDI_DEV.findall(t))):
            return "mr"
        detected = detect_language(t, fallback)
        if detected:
            return detected
    return fallback


def classify_intent(text: str) -> str:
    t = text.lower()
    if any(
        k in t
        for k in [
            "salary", "wage", "tankhwah", "वेतन", "मजदूरी", "पैसे", "money", "pay me", "paisa",
            "पेमेंट", "पगार", "payment", "employer", "एम्प्लॉयर",
        ]
    ):
        return "unpaid_wages"
    if any(k in t for k in ["rent", "landlord", "tenant", "kiraya"]):
        return "tenancy"
    if any(k in t for k in ["fraud", "scam", "upi", "cheat"]):
        return "financial_fraud"
    if any(k in t for k in ["police", "fir", "station"]):
        return "police_interaction"
    if any(k in t for k in ["consumer", "refund", "warranty"]):
        return "consumer"
    return "general_legal"


def extract_facts(text: str) -> dict[str, Any]:
    facts: dict[str, Any] = {}
    for pattern, state in STATE_PATTERNS:
        if re.search(pattern, text, re.IGNORECASE):
            facts["state"] = state
            break

    if re.search(
        r"contract|gig|temporary|freelanc|daily[- ]?wage|ठेका|ठेके|कॉन्ट्रॅक्ट|कंत्राटी|अस्थायी|रोजंदारी|दिहाड़ी",
        text,
        re.IGNORECASE,
    ):
        facts["employment_type"] = "contractual"
    elif re.search(
        r"full[- ]?time|permanent|salaried|regular|\bemployee\b|\bstaff\b|private (job|company|sector|firm)"
        r"|naukri|पूर्णकालिक|स्थायी|कर्मचारी|नौकरी|पूर्णवेळ|कायम|नोकरी",
        text,
        re.IGNORECASE,
    ):
        facts["employment_type"] = "full_time"

    months = re.search(r"(\d+)\s*(month|mahine|maheene|महीने)", text, re.IGNORECASE)
    if months:
        facts["unpaid_months"] = int(months.group(1))
    else:
        word_months = re.search(
            r"\b(ek|do|teen|char|chaar|panch|chhe|saat|aath|nau|das)\s*(month|mahine|maheene)\b",
            text,
            re.IGNORECASE,
        )
        if word_months:
            facts["unpaid_months"] = _HINDI_NUM[word_months.group(1).lower()]

    name = re.search(
        r"(?:mera naam|my name is|माझे\s*नाव|नाम(?:\s+है|\s+आहे)?)\s+([A-Za-z\u0900-\u097F]{2,40})",
        text,
        re.IGNORECASE,
    )
    if name:
        facts["name"] = name.group(1).strip()
    else:
        # "I am Arjun" / "I'm Arjun" — reject prepositions/articles
        iam = re.search(
            r"\b(?:i am|i'm)\s+([A-Za-z\u0900-\u097F]{2,40})\b",
            text,
            re.IGNORECASE,
        )
        stop = {
            "in", "at", "on", "from", "a", "an", "the", "not", "still", "here",
            "looking", "trying", "working", "calling", "asking",
        }
        if iam and iam.group(1).lower() not in stop:
            facts["name"] = iam.group(1).strip()
        else:
            # "अर्जुन है" style — treat as name only, never as state
            short = re.match(r"^([A-Za-z\u0900-\u097F]{2,30})\s+है\b", text.strip())
            if short and short.group(1).lower() not in {"main", "yeh", "woh", "aap"}:
                facts["name"] = short.group(1)

    return facts


def identify_jurisdiction(facts: dict[str, Any]) -> str | None:
    return facts.get("state")


def missing_information(intent: str, facts: dict[str, Any]) -> list[str]:
    missing: list[str] = []
    if intent == "unpaid_wages":
        if "state" not in facts:
            missing.append("state")
        if "employment_type" not in facts:
            missing.append("employment_type")
    elif intent in {"tenancy", "financial_fraud", "consumer", "police_interaction", "general_legal"}:
        if "state" not in facts:
            missing.append("state")
    return missing


def clarification_question(
    field: str,
    language: str,
    *,
    attempt: int = 1,
    facts: dict[str, Any] | None = None,
) -> str:
    facts = facts or {}
    name = facts.get("name")
    n = f", {name}" if name else ""

    state_q = {
        "en": [
            "Which Indian state are you working in? (City helps too.)",
            f"Thanks{n} — which state should I check labour rules for — e.g. Maharashtra, Delhi, Karnataka?",
            f"Thanks{n} — please name the state clearly so I can find the right law.",
        ],
        "hi": [
            "आप किस भारतीय राज्य में काम करते हैं? (शहर भी बता दें।)",
            f"धन्यवाद{n} — कौन सा राज्य है — जैसे Maharashtra, Delhi, Karnataka?",
            f"धन्यवाद{n} — राज्य का नाम साफ़ बताएँ ताकि सही कानून मिल सके।",
        ],
        "mr": [
            "तुम्ही कोणत्या भारतीय राज्यात काम करता? (शहरही सांगा.)",
            f"धन्यवाद{n} — कोणते राज्य — उदा. Maharashtra, Delhi, Karnataka?",
            f"धन्यवाद{n} — राज्याचे नाव स्पष्ट सांगा जेणेकरून योग्य कायदा सापडेल.",
        ],
        "bn": [
            "আপনি কোন ভারতীয় রাজ্যে কাজ করেন? (শহরও বলুন।)",
            f"ধন্যবাদ{n} — কোন রাজ্য — যেমন Maharashtra, Delhi, Karnataka?",
        ],
        "ta": [
            "நீங்கள் எந்த இந்திய மாநிலத்தில் வேலை செய்கிறீர்கள்? (நகரமும் சொல்லுங்கள்.)",
            f"நன்றி{n} — எந்த மாநிலம் — எ.கா. Maharashtra, Delhi, Karnataka?",
        ],
        "te": [
            "మీరు ఏ భారతీయ రాష్ట్రంలో పని చేస్తున్నారు? (నగరం కూడా చెప్పండి.)",
            f"ధన్యవాదాలు{n} — ఏ రాష్ట్రం — ఉదా. Maharashtra, Delhi, Karnataka?",
        ],
        "kn": [
            "ನೀವು ಯಾವ ಭಾರತೀಯ ರಾಜ್ಯದಲ್ಲಿ ಕೆಲಸ ಮಾಡುತ್ತೀರಿ? (ನಗರವನ್ನೂ ಹೇಳಿ.)",
            f"ಧನ್ಯವಾದಗಳು{n} — ಯಾವ ರಾಜ್ಯ — ಉದಾ. Maharashtra, Delhi, Karnataka?",
        ],
        "ml": [
            "നിങ്ങൾ ഏത് ഇന്ത്യൻ സംസ്ഥാനത്താണ് ജോലി ചെയ്യുന്നത്? (നഗരവും പറയൂ.)",
            f"നന്ദി{n} — ഏത് സംസ്ഥാനം — ഉദാ. Maharashtra, Delhi, Karnataka?",
        ],
        "gu": [
            "તમે કયા ભારતીય રાજ્યમાં કામ કરો છો? (શહેર પણ કહો.)",
            f"આભાર{n} — કયું રાજ્ય — જેમ કે Maharashtra, Delhi, Karnataka?",
        ],
        "pa": [
            "ਤੁਸੀਂ ਕਿਹੜੇ ਭਾਰਤੀ ਰਾਜ ਵਿੱਚ ਕੰਮ ਕਰਦੇ ਹੋ? (ਸ਼ਹਿਰ ਵੀ ਦੱਸੋ.)",
            f"ਧੰਨਵਾਦ{n} — ਕਿਹੜਾ ਰਾਜ — ਜਿਵੇਂ Maharashtra, Delhi, Karnataka?",
        ],
        "or": [
            "ଆପଣ କେଉଁ ଭାରତୀୟ ରାଜ୍ୟରେ କାମ କରନ୍ତି? (ସହର ମଧ୍ୟ କୁହନ୍ତୁ।)",
            f"ଧନ୍ୟବାଦ{n} — କେଉଁ ରାଜ୍ୟ — ଯଥା Maharashtra, Delhi, Karnataka?",
        ],
        "as": [
            "আপুনি কোন ভাৰতীয় ৰাজ্যত কাম কৰে? (চহৰো কওক।)",
            f"ধন্যবাদ{n} — কোন ৰাজ্য — যেনে Maharashtra, Delhi, Karnataka?",
        ],
        "ur": [
            "آپ کس بھارتی ریاست میں کام کرتے ہیں؟ (شہر بھی بتائیں۔)",
            f"شکریہ{n} — کون سی ریاست — جیسے Maharashtra, Delhi, Karnataka؟",
        ],
    }
    employment_q = {
        "en": [
            "Are you a full-time employee or a contractual / gig worker?",
            f"Thanks{n} — is your job permanent/full-time, or contract/gig?",
        ],
        "hi": [
            "क्या आप पूर्णकालिक कर्मचारी हैं या ठेका / गिग वर्कर?",
            f"धन्यवाद{n} — आपकी नौकरी permanent/full-time है या contract/gig?",
        ],
        "mr": [
            "तुम्ही पूर्णवेळ कर्मचारी आहात की करार / गिग कामगार?",
            f"धन्यवाद{n} — तुमची नोकरी permanent/full-time आहे की contract/gig?",
        ],
        "bn": ["আপনি কি ফুল-টাইম কর্মী, নাকি চুক্তিভিত্তিক / গিগ?"],
        "ta": ["நீங்கள் முழுநேர பணியாளரா அல்லது ஒப்பந்த / கிக் பணியாளரா?"],
        "te": ["మీరు ఫుల్-టైమ్ ఉద్యోగినా లేదా కాంట్రాక్ట్ / గిగ్?"],
        "kn": ["ನೀವು ಪೂರ್ಣಾವಧಿ ನೌಕರರೇ ಅಥವಾ ಒಪ್ಪಂದ / ಗಿಗ್?"],
        "ml": ["നിങ്ങൾ ഫുൾ-ടൈം ജീവനക്കാരനാണോ അതോ കരാർ / ഗിഗ്?"],
        "gu": ["શું તમે ફુલ-ટાઇમ કર્મચારી છો કે કોન્ટ્રાક્ટ / ગિગ?"],
        "pa": ["ਕੀ ਤੁਸੀਂ ਫੁੱਲ-ਟਾਈਮ ਕਰਮਚਾਰੀ ਹੋ ਜਾਂ ਕੰਟਰੈਕਟ / ਗਿਗ?"],
        "or": ["ଆପଣ ଫୁଲ୍-ଟାଇମ୍ କର୍ମଚାରୀ ନା ଚୁକ୍ତି / ଗିଗ୍?"],
        "as": ["আপুনি ফুল-টাইম কৰ্মচাৰীনে নে চুক্তি / গিগ?"],
        "ur": ["کیا آپ فل ٹائم ملازم ہیں یا کنٹریکٹ / گگ؟"],
    }
    variants = {"state": state_q, "employment_type": employment_q}
    lang = language if language in state_q else "en"
    options = variants.get(field, {}).get(lang) or variants.get(field, {}).get("en") or [
        "Could you share one more detail so I can identify the correct jurisdiction?"
    ]
    idx = min(max(attempt - 1, 0), len(options) - 1)
    return options[idx]


async def run_citizen_pipeline(
    user_text: str,
    *,
    language_hint: str = "en",
    db=None,
    prior_user_texts: list[str] | None = None,
    prior_facts: dict[str, Any] | None = None,
    prior_intent: str | None = None,
    prior_missing_field: str | None = None,
    clarification_attempts: int = 0,
    prior_answer: dict[str, Any] | None = None,
    case_context: dict[str, Any] | None = None,
) -> CitizenState:
    history = "\n".join(prior_user_texts or [])
    combined = f"{history}\n{user_text}".strip()
    state: CitizenState = {"user_text": user_text}
    all_user_texts = list(prior_user_texts or []) + [user_text]

    # Per-turn oscillation, then lock reply lang to most recent *clear* user utterance
    turn_lang = resolve_reply_language(user_text, language_hint)
    reply_lang = clear_language_from_texts(all_user_texts, fallback=turn_lang)
    state["language"] = reply_lang

    llm = get_llm()
    from app.services.llm import lang_label as _lang_label

    if prior_answer and prior_answer.get("content") and is_translation_request(user_text):
        return await _translate_previous_answer(state, prior_answer, reply_lang, llm, prior_facts, prior_intent)

    # Hindi/Marathi typed in Roman letters ("Isne meri FIR refuse kar diya") → reply in Roman letters
    script_source = next(
        (t for t in reversed(all_user_texts) if t.strip() and not is_weak_place_reply(t)),
        user_text,
    )
    roman_reply = reply_lang in {"hi", "mr"} and is_roman_script(script_source)
    lang_name = (
        f"{_lang_label(reply_lang).split(' (')[0]} written in Roman/Latin letters (like the user, e.g. Hinglish)"
        if roman_reply
        else _lang_label(reply_lang)
    )

    classified = classify_intent(combined)
    state["intent"] = classified if classified != "general_legal" else (prior_intent or classified)

    merged_facts = dict(prior_facts or {})
    # Never keep stale "raw" overwriting
    merged_facts.pop("raw", None)
    new_facts = extract_facts(user_text)
    merged_facts.update(new_facts)
    # Also scan full history for state if still missing
    if "state" not in merged_facts:
        hist_facts = extract_facts(combined)
        if hist_facts.get("state"):
            merged_facts["state"] = hist_facts["state"]
    if case_context and case_context.get("jurisdiction") and "state" not in merged_facts:
        # Case jurisdiction often looks like "Maharashtra" / "Delhi"
        merged_facts["state"] = case_context["jurisdiction"]
    merged_facts["raw"] = combined
    state["facts"] = merged_facts
    state["jurisdiction"] = identify_jurisdiction(merged_facts) or (
        case_context.get("jurisdiction") if case_context else None
    )
    # When discussing an existing case with uploads, skip state clarification
    if case_context and case_context.get("document_count", 0) > 0:
        state["missing_fields"] = []
    else:
        state["missing_fields"] = missing_information(state["intent"], merged_facts)

    lang_instruction = (
        f"CRITICAL LANGUAGE RULE: Reply ONLY in {lang_name} "
        f"(language code: {reply_lang}). "
        "If the user asked for a specific language, use it. "
        "Ignore earlier turns written in other languages. "
        "Do not switch language mid-reply. Keep legal abbreviations (FIR, BNSS, CrPC, Art., S.) as is."
    )

    if state["missing_fields"]:
        field = state["missing_fields"][0]
        attempt = clarification_attempts + 1 if field == prior_missing_field else 1
        # AI-written clarification (falls back to templates inside StubLLM)
        clarify_messages = [
            {
                "role": "system",
                "content": (
                    "You are A.T.A., a voice-first Indian legal assistant. "
                    "Ask exactly ONE short clarifying question. "
                    "No preamble, no bullet lists, no disclaimer. "
                    f"Missing fact to collect: {field}. "
                    f"Attempt number: {attempt} (rephrase if >1; do not repeat the same wording). "
                    f"{lang_instruction}"
                ),
            },
            {
                "role": "user",
                "content": (
                    f"Conversation so far:\n{combined}\n\n"
                    f"Known facts: { {k: v for k, v in merged_facts.items() if k != 'raw'} }\n"
                    f"Intent: {state['intent']}\n"
                    f"Ask for: {field}\n"
                    f"Reply language required: {reply_lang}"
                ),
            },
        ]
        try:
            question = await llm.complete(
                clarify_messages,
                mode="clarify",
                temperature=0.4,
                structured_context={
                    "missing_fields": state["missing_fields"],
                    "language": reply_lang,
                    "facts": merged_facts,
                    "attempt": attempt,
                },
            )
            question = (question or "").strip().split("\n")[0].strip()
        except Exception:
            question = clarification_question(
                field, reply_lang, attempt=attempt, facts=merged_facts
            )
        if not question:
            question = clarification_question(
                field, reply_lang, attempt=attempt, facts=merged_facts
            )
        state["clarification"] = question
        state["sources"] = []
        state["answer"] = question
        state["validated"] = True
        state["uncertainty"] = None
        return state

    retrieval_query = combined
    if state["intent"] == "unpaid_wages":
        retrieval_query = f"unpaid wages salary India {state.get('jurisdiction') or ''} {combined}"

    corpus_sources: list[dict[str, Any]] = []
    if db is not None:
        corpus_sources = await search_chunks_for_query(
            db,
            retrieval_query,
            jurisdiction=state.get("jurisdiction"),
            limit=5,
        )

    def _case_block() -> str:
        if not case_context:
            return ""
        from app.services.case_context import format_case_prompt_block

        return format_case_prompt_block(case_context) + "\n\n"

    def _india_aid_block(jurisdiction: str | None) -> str:
        from app.services.india_portals import legal_aid_bundle, portals_for

        aid = legal_aid_bundle(jurisdiction)
        portals = portals_for(jurisdiction)[:8]
        portal_lines = "; ".join(f"{p['name']} ({p['url']})" for p in portals)
        return (
            f"Official portals to prefer: {portal_lines}\n"
            f"Legal aid pathway: {aid['title']} — steps: {'; '.join(aid['steps'][:2])} "
            f"Cite: {', '.join(aid['citations'])}.\n"
        )

    answer_messages = [
        {
            "role": "system",
            "content": (
                "You are A.T.A. (Awaaz · Tathya · Adhikar), an Indian legal information assistant. "
                "Use live web search when available. Prefer official sources: "
                "Constitution of India (legislative.gov.in / india.gov.in), India Code, "
                " egazette, labour.gov.in, Shram Suvidha, SCI judgments, High Courts, state labour departments. "
                "Never invent section numbers, case names, or URLs — only cite what search/corpus supports. "
                "Cite precisely: 'Art. 22(1), Constitution of India', 'S. 35, BNSS 2023', 'S. 18, Code on Wages 2019'. "
                "Criminal law changed on 1 July 2024: IPC → Bharatiya Nyaya Sanhita (BNS) 2023, "
                "CrPC → Bharatiya Nagarik Suraksha Sanhita (BNSS) 2023, Evidence Act → Bharatiya Sakshya Adhiniyam (BSA) 2023. "
                "Cite the NEW section first and the old one in brackets, e.g. 'S. 47, BNSS 2023 (old S. 50 CrPC)'. "
                f"{SECTION_MAP}"
                "Every bullet under 'The law' MUST end with a citation; drop any point you cannot cite. "
                "Do NOT include an Understanding/recap of the user's message.\n\n"
                "OUTPUT FORMAT — two parts separated by a line containing exactly ===DETAILS===\n"
                "PART 1 (summary, max ~90 words, this is what the user sees and hears first):\n"
                "**In short:** one plain sentence that directly answers the question.\n"
                "**The law:** 3–5 bullets; each bullet is one short right/rule ending with its exact citation in brackets.\n"
                "**Do this now:** 2–3 numbered, concrete actions (office, helpline, document).\n"
                "Always keep these three bold labels (translated into the reply language). "
                "No links, no disclaimer in part 1.\n"
                "===DETAILS===\n"
                "PART 2 (full explanation): ### Jurisdiction, ### Constitution & law (detailed bullets with citations, "
                "landmark judgments only if verified), ### Resources (markdown links to official pages), "
                "### Next steps, then a one-line disclaimer.\n"
                f"{lang_instruction}"
            ),
        },
        {
            "role": "user",
            "content": (
                _case_block()
                + f"Reply language required: {reply_lang} ({lang_name})\n"
                f"Intent: {state['intent']}\n"
                f"Facts: { {k: v for k, v in merged_facts.items() if k != 'raw'} }\n"
                f"Jurisdiction: {state['jurisdiction']}\n"
                f"Local corpus hits (may be incomplete): {corpus_sources}\n"
                f"{_india_aid_block(state.get('jurisdiction'))}"
                f"User's latest message: {user_text}\n"
                f"Full conversation:\n{combined}\n\n"
                "Search the live web for current official Indian legal resources for this situation, "
                "then answer using the required structure. "
                "Every legal claim in The law bullets must end with a real citation. "
                "When free legal aid is relevant, mention DLSA/NALSA with a portal link. "
                f"Write the entire answer in {lang_name} only."
            ),
        },
    ]

    answer_context = {
        "user_text": combined,
        "jurisdiction": state.get("jurisdiction"),
        "sources": corpus_sources,
        "language": reply_lang,
    }
    try:
        answer, web_sources = await llm.complete_grounded(
            answer_messages,
            mode="citizen",
            web_search=True,
            structured_context=answer_context,
        )
        if not (answer or "").strip():
            raise ValueError("empty LLM answer")
    except Exception as exc:  # quota, network, provider outage
        logger.warning("citizen_llm_fallback", error=str(exc)[:200])
        answer, web_sources = await StubLLMProvider().complete_grounded(
            answer_messages,
            mode="citizen",
            web_search=False,
            structured_context=answer_context,
        )

    # Merge corpus + live web citations
    merged_sources: list[dict[str, Any]] = []
    seen_urls: set[str] = set()
    for s in (web_sources or []) + (corpus_sources or []):
        url = (s.get("source_url") or "").strip()
        if not url or url in seen_urls:
            continue
        seen_urls.add(url)
        merged_sources.append(s)

    state["sources"] = merged_sources
    if not merged_sources:
        state["uncertainty"] = (
            "Live search / corpus returned no verifiable links for these facts. "
            "Treat guidance as general and verify on official portals."
        )
    summary, details = split_summary_details(answer)
    state["answer"] = summary
    state["details"] = details
    state["validated"] = True
    return state


SECTION_MAP = (
    "Verified new↔old mapping (use exactly; never pair a new section with a different old one): "
    "BNSS↔CrPC: S. 35↔S. 41 (arrest without warrant; 35(3)↔41A notice), S. 36↔S. 41B (arrest memo), "
    "S. 38↔S. 41D (lawyer during interrogation), S. 43(5)↔S. 46(4) (women not arrested after sunset), "
    "S. 47↔S. 50 (grounds of arrest), S. 48↔S. 50A (inform relative), S. 58↔S. 57 (24-hour production), "
    "S. 173↔S. 154 (FIR; 173(1) allows e-FIR and Zero FIR), S. 173(4)↔S. 154(3) (complaint to SP when FIR refused), "
    "S. 175(3)↔S. 156(3) (Magistrate orders investigation/FIR), S. 180↔S. 161, S. 183↔S. 164, S. 187↔S. 167 (remand), "
    "S. 193↔S. 173 (charge-sheet), S. 223↔S. 200 (complaint case before Magistrate), "
    "S. 478↔S. 436, S. 480↔S. 437, S. 482↔S. 438 (anticipatory bail), S. 483↔S. 439, S. 528↔S. 482 (High Court inherent powers). "
    "BNS↔IPC: S. 199↔S. 166A (public servant refusing to record FIR), S. 103↔S. 302, S. 115↔S. 323, "
    "S. 303↔S. 379 (theft), S. 308↔S. 384 (extortion), S. 316↔S. 406, S. 318↔S. 420 (cheating), "
    "S. 351↔S. 506, S. 356↔S. 499/500, S. 85↔S. 498A. BSA↔Evidence Act: S. 63↔S. 65B. "
    "Landmark: Lalita Kumari v. Govt. of U.P., (2014) 2 SCC 1 — FIR registration is mandatory for cognizable offences; "
    "D.K. Basu v. State of W.B., (1997) 1 SCC 416 — arrest safeguards. "
)


async def _translate_previous_answer(
    state: CitizenState,
    prior_answer: dict[str, Any],
    reply_lang: str,
    llm,
    prior_facts: dict[str, Any] | None,
    prior_intent: str | None,
) -> CitizenState:
    """Restate the previous answer in the requested language, keeping its content and citations."""
    from app.services.llm import lang_label

    summary = (prior_answer.get("content") or "").strip()
    details = (prior_answer.get("details") or "").strip()
    source = f"{summary}\n\n===DETAILS===\n\n{details}" if details else summary
    target = lang_label(reply_lang)
    messages = [
        {
            "role": "system",
            "content": (
                f"Translate the legal answer below into {target}. "
                "Translate faithfully: do not add, drop or change any fact, step, article or section number. "
                "Keep all markdown (bold labels, bullets, numbering, headings, links) and keep the line "
                "===DETAILS=== exactly as is if present. Keep citations like 'S. 173(4), BNSS 2023 (old S. 154(3) CrPC)' "
                "and 'Art. 21, Constitution of India' in standard English form. Output only the translation."
            ),
        },
        {"role": "user", "content": source},
    ]
    try:
        translated = (await llm.complete(messages, mode="translate", temperature=0)).strip()
        if not translated:
            raise ValueError("empty translation")
    except Exception as exc:
        logger.warning("translate_fallback", error=str(exc)[:200])
        translated = source

    facts = dict(prior_facts or {})
    state["intent"] = prior_intent or "general_legal"
    state["facts"] = facts
    state["jurisdiction"] = identify_jurisdiction(facts)
    state["missing_fields"] = []
    state["clarification"] = None
    state["sources"] = list(prior_answer.get("citations") or [])
    state["uncertainty"] = None
    new_summary, new_details = split_summary_details(translated)
    state["answer"] = new_summary
    state["details"] = new_details
    state["validated"] = True
    return state


DETAILS_MARKER = re.compile(r"^\s*=+\s*DETAILS\s*=+\s*$", re.IGNORECASE | re.MULTILINE)


def split_summary_details(answer: str) -> tuple[str, str | None]:
    """Split the LLM answer into the short summary and the optional full explanation."""
    text = (answer or "").strip()
    match = DETAILS_MARKER.search(text)
    if not match:
        return text, None
    summary = text[: match.start()].strip()
    details = text[match.end() :].strip() or None
    if not summary:
        return details or text, None
    return summary, details


def build_langgraph():
    try:
        from langgraph.graph import END, StateGraph
    except Exception:
        return None

    async def node_language(state: CitizenState) -> CitizenState:
        state["language"] = detect_language(state["user_text"], state.get("language", "en"))
        return state

    async def node_intent(state: CitizenState) -> CitizenState:
        state["intent"] = classify_intent(state["user_text"])
        state["facts"] = extract_facts(state["user_text"])
        return state

    graph = StateGraph(CitizenState)
    graph.add_node("language", node_language)
    graph.add_node("intent", node_intent)
    graph.set_entry_point("language")
    graph.add_edge("language", "intent")
    graph.add_edge("intent", END)
    return graph.compile()
