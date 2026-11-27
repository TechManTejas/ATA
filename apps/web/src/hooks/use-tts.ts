"use client";

import { useCallback, useRef, useState } from "react";

/**
 * Speaks assistant replies aloud.
 * Prefers browser SpeechSynthesis (works offline-capable, no API key).
 * Optionally fetches open-source Piper audio from the API when configured.
 */
export function useTts() {
  const [speaking, setSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stop = useCallback(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setSpeaking(false);
  }, []);

  const speakBrowser = useCallback((text: string, lang = "en-IN") => {
    if (typeof window === "undefined" || !window.speechSynthesis) return false;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(stripMarkdown(text).slice(0, 1200));
    utter.lang = lang;
    utter.rate = 0.95;
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang.startsWith(lang.slice(0, 2)) && /female|natural|neural/i.test(v.name)) ||
      voices.find((v) => v.lang.startsWith(lang.slice(0, 2))) ||
      voices.find((v) => v.lang.startsWith("en"));
    if (preferred) utter.voice = preferred;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
    return true;
  }, []);

  const speak = useCallback(
    async (text: string, lang = "en-IN") => {
      stop();
      const plain = stripMarkdown(text);
      if (!plain.trim()) return;

      try {
        const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
        const token = localStorage.getItem("ata_access");
        const res = await fetch(`${API_URL}/api/speech/tts`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ text: plain.slice(0, 2000), language: lang.slice(0, 2) }),
        });
        if (res.ok) {
          const contentType = res.headers.get("content-type") || "";
          if (contentType.includes("audio")) {
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            audioRef.current = audio;
            setSpeaking(true);
            audio.onended = () => {
              setSpeaking(false);
              URL.revokeObjectURL(url);
            };
            audio.onerror = () => setSpeaking(false);
            await audio.play();
            return;
          }
          // JSON fallback — use browser TTS
          await res.json().catch(() => null);
        }
      } catch {
        // fall through to browser
      }
      speakBrowser(plain, lang);
    },
    [speakBrowser, stop],
  );

  return { speak, stop, speaking };
}

function stripMarkdown(text: string) {
  return text
    .replace(/\*\*?/g, "")
    .replace(/#{1,6}\s*/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/`+/g, "")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, " ")
    .trim();
}
