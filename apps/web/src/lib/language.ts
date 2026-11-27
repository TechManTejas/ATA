/** Client-side language helpers for STT/TTS oscillation. */

const INDIC_SCRIPT = /[\u0900-\u097F\u0980-\u09FF\u0A00-\u0A7F\u0A80-\u0AFF\u0B00-\u0B7F\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F\u0600-\u06FF]/;

const HINGLISH = /\b(nahi|nahin|mera|meri|mere|aap|hai|hain|kya|paisa|tankhwah|mujhe|abhi)\b/i;
const MARATHI_LATIN =
  /\b(maza|maze|majha|majhe|majhya|mala|ahe|aahe|khele|kele|kelay|pagar|nahi\s*khele|nahi\s*dile)\b/i;
const ENGLISH = /\b(i|want|my|employer|pay|money|salary|please|help|not|paid|wages|the|and|for)\b/i;

const BCP47: Record<string, string> = {
  en: "en-IN",
  hi: "hi-IN",
  bn: "bn-IN",
  ta: "ta-IN",
  te: "te-IN",
  mr: "mr-IN",
  gu: "gu-IN",
  kn: "kn-IN",
  ml: "ml-IN",
  pa: "pa-IN",
  ur: "ur-IN",
  or: "or-IN",
};

/** Detect language of a single utterance for oscillation. */
export function detectClientLanguage(text: string, fallback = "en"): string {
  if (!text?.trim()) return fallback;
  if (/[\u0900-\u097F]/.test(text)) {
    const mr = (text.match(/माझे|मला|आहे|आहोत|केली|केले|आता|इथे|पेमेंट|पगार|एम्प्लॉयर/g) || []).length;
    const hi = (text.match(/मेरा|मेरी|मुझे|नहीं|है|हूँ|क्या|वेतन|पैसे/g) || []).length;
    if (mr > hi) return "mr";
    if (hi > mr) return "hi";
    return fallback === "mr" || fallback === "hi" ? fallback : "hi";
  }
  if (/[ৰৱ]/.test(text)) return "as";
  if (/[\u0980-\u09FF]/.test(text)) return "bn";
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta";
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn";
  if (/[\u0D00-\u0D7F]/.test(text)) return "ml";
  if (/[\u0A80-\u0AFF]/.test(text)) return "gu";
  if (/[\u0A00-\u0A7F]/.test(text)) return "pa";
  if (/[\u0B00-\u0B7F]/.test(text)) return "or";
  if (/[\u0600-\u06FF]/.test(text)) return "ur";

  if (MARATHI_LATIN.test(text)) return "mr";
  const en = (text.match(ENGLISH) || []).length;
  const hi = (text.match(HINGLISH) || []).length;
  if (en >= 2 && en > hi) return "en";
  if (hi >= 2 && hi >= en) return "hi";
  if (en > 0) return "en";
  if (hi > 0) return "hi";
  return fallback;
}

export function toSpeechLocale(code: string): string {
  const base = (code || "en").slice(0, 2).toLowerCase();
  return BCP47[base] || `${base}-IN`;
}

/**
 * Pick STT locale for the *next* turn.
 * Prefer Latin `en-IN` when the last utterance was English so English
 * is not forced into Devanagari (common Web Speech bug with hi-IN).
 */
export function nextSttLocale(lastText: string, lastLang: string, preferred = "en"): string {
  const detected = detectClientLanguage(lastText, lastLang || preferred);
  // If text has Indic script, lock STT to that language
  if (INDIC_SCRIPT.test(lastText)) {
    return toSpeechLocale(detected);
  }
  // Latin script → en-IN so English/Hinglish stays in Latin letters
  if (/[A-Za-z]/.test(lastText) && !INDIC_SCRIPT.test(lastText)) {
    return "en-IN";
  }
  return toSpeechLocale(detected || preferred);
}
