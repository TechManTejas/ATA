"use client";

import { useCallback, useRef, useState } from "react";
import type { VoiceState } from "@ata/shared-types";
import { api } from "@/lib/api";
import { nextSttLocale, toSpeechLocale } from "@/lib/language";

type RecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getSpeechRecognition(): (new () => RecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => RecognitionLike;
    webkitSpeechRecognition?: new () => RecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function useVoiceSession({
  conversationId,
  language = "en",
  onConfirmedTranscript,
}: {
  conversationId?: string;
  /** Base language code like "en" or "hi" — oscillates after each turn */
  language?: string;
  onConfirmedTranscript?: (text: string) => void;
}) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [state, setState] = useState<VoiceState>("IDLE");
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [speechLang, setSpeechLang] = useState(() => toSpeechLocale(language));
  const recognitionRef = useRef<RecognitionLike | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const speechLangRef = useRef(speechLang);
  const transcriptRef = useRef("");
  const finalizedRef = useRef(false);

  const setOscillatingLang = useCallback((locale: string) => {
    speechLangRef.current = locale;
    setSpeechLang(locale);
  }, []);

  /** Call after each user/assistant turn so STT follows the conversation language. */
  const syncLanguageFromText = useCallback(
    (text: string, langHint?: string) => {
      const next = nextSttLocale(text, langHint || language, language);
      setOscillatingLang(next);
    },
    [language, setOscillatingLang],
  );

  const transition = useCallback(async (sid: string, event: string, text?: string) => {
    try {
      const updated = (await api.voiceTransition(sid, event, text)) as {
        state: VoiceState;
        transcript?: string;
      };
      setState(updated.state);
      if (updated.transcript) setTranscript(updated.transcript);
      return updated;
    } catch (e) {
      console.warn("voice transition failed", e);
      return null;
    }
  }, []);

  const ensureSession = useCallback(async () => {
    if (sessionIdRef.current) return sessionIdRef.current;
    try {
      const session = (await api.createVoiceSession({
        conversation_id: conversationId,
        language: speechLangRef.current.slice(0, 2),
        consent_given: true,
      })) as { id: string; state: VoiceState };
      sessionIdRef.current = session.id;
      setSessionId(session.id);
      setState(session.state);
      return session.id;
    } catch (e) {
      const localId = `local-${Date.now()}`;
      sessionIdRef.current = localId;
      setSessionId(localId);
      setState("IDLE");
      console.warn("voice session create failed; continuing locally", e);
      return localId;
    }
  }, [conversationId]);

  const start = useCallback(async () => {
    setError(null);
    transcriptRef.current = "";
    finalizedRef.current = false;
    setTranscript("");
    try {
      const sid = await ensureSession();
      setState("RECORDING");
      if (!sid.startsWith("local-")) {
        const started = await transition(sid, "start_recording");
        if (!started) {
          setError("Could not start the voice session. Please try again.");
          setState("ERROR");
          return;
        }
      }

      const Recognition = getSpeechRecognition();
      if (!Recognition) {
        setError("Speech recognition unavailable in this browser. Please type instead.");
        setState("ERROR");
        if (!sid.startsWith("local-")) {
          await transition(sid, "error");
          await transition(sid, "reset");
        } else {
          setState("IDLE");
        }
        return;
      }

      const finishTranscript = (value: string) => {
        const finalText = value.trim();
        if (!finalText || finalizedRef.current) return;

        finalizedRef.current = true;
        transcriptRef.current = finalText;
        setTranscript(finalText);
        syncLanguageFromText(finalText);

        if (sid.startsWith("local-")) {
          setState("AWAITING_CONFIRMATION");
          return;
        }

        void (async () => {
          const stopped = await transition(sid, "stop_recording");
          if (!stopped) {
            setError("Could not finish recording. Please try again.");
            setState("ERROR");
            return;
          }
          const ready = await transition(sid, "transcript_ready", finalText);
          if (!ready) {
            setError("Could not process the transcript. Please try again.");
            setState("ERROR");
          }
        })();
      };

      const recognition = new Recognition();
      // Oscillating locale — never lock forever to hi-IN (forces Devanagari on English)
      recognition.lang = speechLangRef.current || "en-IN";
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.onresult = (event) => {
        const results = event.results as ArrayLike<{
          0: { transcript: string };
          isFinal?: boolean;
        }>;
        let interim = "";
        let finalText = "";
        for (let i = 0; i < results.length; i++) {
          const r = results[i];
          const piece = r?.[0]?.transcript || "";
          if (r?.isFinal) finalText += piece;
          else interim += piece;
        }
        const text = (finalText || interim).trim();
        transcriptRef.current = text;
        setTranscript(text);
        if (finalText.trim()) {
          finishTranscript(finalText);
        }
      };
      recognition.onerror = (event) => {
        if (event.error === "aborted" || event.error === "no-speech") {
          if (!transcriptRef.current.trim()) {
            finalizedRef.current = true;
            setState("IDLE");
            if (!sid.startsWith("local-")) void transition(sid, "reset");
          }
          return;
        }
        finalizedRef.current = true;
        setError(event.error || "Speech recognition failed. You can type instead.");
        setState("ERROR");
        if (!sid.startsWith("local-")) void transition(sid, "error");
      };
      recognition.onend = () => {
        const current = transcriptRef.current.trim();
        if (current) {
          finishTranscript(current);
        } else if (!finalizedRef.current) {
          finalizedRef.current = true;
          setState("IDLE");
          if (!sid.startsWith("local-")) void transition(sid, "reset");
        }
      };
      recognitionRef.current = recognition;
      recognition.start();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start voice session");
      setState("ERROR");
    }
  }, [ensureSession, transition, syncLanguageFromText]);

  const stop = useCallback(async () => {
    recognitionRef.current?.stop();
  }, []);

  const confirm = useCallback(async () => {
    const sid = sessionIdRef.current;
    if (!transcript) return;
    setState("PROCESSING");
    syncLanguageFromText(transcript);
    if (sid && !sid.startsWith("local-")) {
      try {
        await api.confirmVoice(sid, transcript);
        await transition(sid, "process_done_text_only");
      } catch (e) {
        console.warn("voice confirm failed", e);
      }
    }
    onConfirmedTranscript?.(transcript);
    setState("IDLE");
  }, [transcript, onConfirmedTranscript, syncLanguageFromText]);

  const reject = useCallback(async () => {
    const sid = sessionIdRef.current;
    if (sid && !sid.startsWith("local-")) {
      await transition(sid, "reject");
    }
    transcriptRef.current = "";
    finalizedRef.current = false;
    setTranscript("");
    await start();
  }, [transition, start]);

  return {
    state,
    transcript,
    error,
    speechLang,
    start,
    stop,
    confirm,
    reject,
    sessionId,
    syncLanguageFromText,
  };
}
