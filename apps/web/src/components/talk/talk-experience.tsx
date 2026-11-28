"use client";

import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  Keyboard,
  Mic,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { Message } from "@ata/shared-types";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useTts } from "@/hooks/use-tts";
import { useVoiceSession } from "@/hooks/use-voice-session";
import { SourceChip } from "@/components/chat/citation-card";
import { Markdown } from "@/components/chat/markdown";
import { LogoMark } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { detectClientLanguage, toSpeechLocale } from "@/lib/language";
import { getAutoSpeak, notifyConversationsChanged, setAutoSpeakPref } from "@/lib/events";
import { cn } from "@/lib/utils";

const THINKING_STEPS = [
  "Understanding your situation",
  "Checking Constitution & statutes",
  "Searching live official sources",
  "Drafting a clear answer",
];

function ThinkingSteps() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep((s) => Math.min(s + 1, THINKING_STEPS.length - 1)), 1800);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-surface/80 px-4 py-3 shadow-soft">
      <div className="space-y-2">
        {THINKING_STEPS.map((label, i) => (
          <div
            key={label}
            className={cn(
              "flex items-center gap-2.5 text-[13px] transition-all duration-500",
              i < step ? "text-muted" : i === step ? "font-medium text-foreground" : "text-muted/40",
            )}
          >
            <span
              className={cn(
                "flex h-4 w-4 items-center justify-center rounded-full",
                i < step ? "bg-success/15 text-success" : i === step ? "bg-accent/15 text-accent" : "bg-surface-2",
              )}
            >
              {i < step ? (
                <Check className="h-2.5 w-2.5" strokeWidth={3} />
              ) : i === step ? (
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
              ) : null}
            </span>
            {i === step ? <span className="ata-shimmer">{label}…</span> : label}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Raised 3D mic — pops when voice-active, softens when idle */
function VoiceOrb({
  recording,
  speaking,
  loading,
  focused,
  onClick,
  size = 120,
}: {
  recording: boolean;
  speaking: boolean;
  loading: boolean;
  focused: boolean;
  onClick: () => void;
  size?: number;
}) {
  const active = recording || speaking || loading;
  const bars = 7;

  return (
    <div className="relative flex flex-col items-center">
      <div
        className="relative flex items-center justify-center"
        style={{ width: size + 80, height: size + 80 }}
      >
        {/* Depth pedestal */}
        <span
          aria-hidden
          className={cn(
            "absolute bottom-[18%] left-1/2 h-4 w-[58%] -translate-x-1/2 rounded-[100%] transition-all duration-500",
            focused ? "bg-accent/25 blur-md scale-110" : "bg-foreground/10 blur-sm scale-100",
          )}
        />

        {focused && (
          <>
            <span
              className={cn(
                "absolute inset-0 rounded-full border ata-pulse-ring",
                recording ? "border-accent/40" : speaking ? "border-rose/45" : "border-accent/25",
              )}
            />
            <span
              className={cn(
                "absolute inset-4 rounded-full border ata-pulse-ring",
                recording ? "border-accent/25" : speaking ? "border-rose/30" : "border-accent/15",
              )}
              style={{ animationDelay: "0.35s" }}
            />
            <span
              className="absolute inset-8 rounded-full border border-accent/10 ata-pulse-ring"
              style={{ animationDelay: "0.7s" }}
            />
          </>
        )}

        <motion.button
          type="button"
          onClick={onClick}
          aria-label={speaking ? "Stop speaking" : recording ? "Stop listening" : "Start talking"}
          animate={{
            y: focused ? -10 : 0,
            scale: focused ? 1.08 : 0.92,
            filter: focused ? "blur(0px) brightness(1)" : "blur(0.6px) brightness(0.92)",
          }}
          transition={{ type: "spring", stiffness: 280, damping: 22 }}
          className={cn(
            "relative z-10 flex items-center justify-center rounded-full text-white outline-none",
            "focus-visible:ring-4 focus-visible:ring-accent/30",
            recording ? "bg-primary" : "bg-accent",
          )}
          style={{
            width: size,
            height: size,
            boxShadow: focused
              ? `
                0 2px 0 rgb(80 12 22),
                0 8px 0 rgb(90 14 26),
                0 14px 0 rgb(70 10 18),
                0 22px 40px -8px rgb(128 24 40 / 0.55),
                inset 0 2px 3px rgb(255 255 255 / 0.28),
                inset 0 -6px 12px rgb(0 0 0 / 0.28)
              `
              : `
                0 1px 0 rgb(80 12 22 / 0.5),
                0 4px 0 rgb(90 14 26 / 0.45),
                0 8px 18px -6px rgb(128 24 40 / 0.35),
                inset 0 1px 2px rgb(255 255 255 / 0.18),
                inset 0 -4px 8px rgb(0 0 0 / 0.22)
              `,
          }}
        >
          {/* Specular highlight */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-[10%] rounded-full opacity-40"
            style={{
              background:
                "radial-gradient(circle at 35% 28%, rgb(255 255 255 / 0.55), transparent 55%)",
            }}
          />

          {speaking || loading ? (
            <span className="relative z-10 flex h-11 items-end gap-[3px]">
              {Array.from({ length: bars }).map((_, i) => (
                <span
                  key={i}
                  className="ata-wave-bar w-[3px] rounded-full bg-white"
                  style={{ height: 28, animationDelay: `${i * 0.08}s` }}
                />
              ))}
            </span>
          ) : recording ? (
            <Square className="relative z-10 h-8 w-8 fill-current" />
          ) : (
            <Mic className="relative z-10 h-10 w-10" strokeWidth={1.7} />
          )}
        </motion.button>
      </div>
    </div>
  );
}

function AnswerDetails({ details }: { details: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-accent"
      >
        {open ? "Hide full explanation" : "Show full explanation"}
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="ata-prose mt-3 border-t border-border/60 pt-3">
              <Markdown text={details} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function TalkExperience({
  conversationId,
  caseId,
  onConversationCreated,
}: {
  conversationId?: string;
  caseId?: string;
  onConversationCreated?: (id: string) => void;
}) {
  const { user } = useAuth();
  const [id, setId] = useState(conversationId);
  const [linkedCaseId, setLinkedCaseId] = useState<string | undefined>(caseId);
  const [caseTitle, setCaseTitle] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [title, setTitle] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [activeLang, setActiveLang] = useState(user?.preferred_language || "en");
  const [chatMode, setChatMode] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { speak, stop, speaking } = useTts();

  const voice = useVoiceSession({
    conversationId: id,
    language: activeLang,
    onConfirmedTranscript: (text) => {
      void send(text);
    },
  });

  useEffect(() => setAutoSpeak(getAutoSpeak()), []);

  useEffect(() => {
    if (!speaking) setSpeakingId(null);
  }, [speaking]);

  useEffect(() => {
    const cid = linkedCaseId || caseId;
    if (!cid) {
      setCaseTitle(null);
      return;
    }
    void api
      .getCase(cid)
      .then((c) => setCaseTitle(c.title))
      .catch(() => setCaseTitle(null));
  }, [linkedCaseId, caseId]);

  useEffect(() => {
    if (!conversationId) return;
    void api
      .getConversation(conversationId)
      .then((d) => {
        setMessages(d.messages);
        setTitle(d.title);
        if (d.case_id) setLinkedCaseId(d.case_id);
        const last = [...d.messages].reverse().find((m) => m.language || m.content);
        if (last) {
          const lang = last.language || detectClientLanguage(last.content, activeLang);
          setActiveLang(lang);
          voice.syncLanguageFromText(last.content, lang);
        }
      })
      .catch(() => setError("Could not open this conversation."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, loading, voice.transcript]);

  useEffect(() => {
    if (voice.state === "AWAITING_CONFIRMATION" && voice.transcript) {
      const t = setTimeout(() => void voice.confirm(), 350);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.state, voice.transcript]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input, chatMode]);

  async function ensureConversation(firstText: string) {
    if (id) return id;
    const conv = await api.createConversation(
      "citizen",
      activeLang || user?.preferred_language || "en",
      firstText.slice(0, 60),
      linkedCaseId || caseId,
    );
    setId(conv.id);
    if (conv.case_id) setLinkedCaseId(conv.case_id);
    onConversationCreated?.(conv.id);
    const caseQ = conv.case_id || linkedCaseId || caseId;
    window.history.replaceState(null, "", `/talk?c=${conv.id}${caseQ ? `&case=${caseQ}` : ""}`);
    return conv.id;
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || loading) return;
    stop();
    setError(null);
    setLoading(true);
    setInput("");

    const turnLang = detectClientLanguage(content, activeLang);
    setActiveLang(turnLang);
    voice.syncLanguageFromText(content, turnLang);

    const optimistic: Message = {
      id: `tmp-${Date.now()}`,
      role: "user",
      content,
      language: turnLang,
      created_at: new Date().toISOString(),
    };
    setMessages((m) => [...m, optimistic]);
    try {
      const convId = await ensureConversation(content);
      const reply = await api.sendMessage(convId, content, turnLang);
      const replyLang = reply.language || detectClientLanguage(reply.content, turnLang);
      setActiveLang(replyLang);
      voice.syncLanguageFromText(reply.content, replyLang);
      setMessages((m) => [...m.filter((x) => x.id !== optimistic.id), { ...optimistic, id: `u-${Date.now()}` }, reply]);
      if (!title) setTitle(content.slice(0, 60));
      notifyConversationsChanged();
      if (autoSpeak) {
        setSpeakingId(reply.id);
        void speak(reply.content, toSpeechLocale(replyLang));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setMessages((m) => m.filter((x) => x.id !== optimistic.id));
      setInput(content);
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  }

  function speakMessage(m: Message) {
    if (speakingId === m.id) {
      stop();
      setSpeakingId(null);
      return;
    }
    stop();
    setSpeakingId(m.id);
    void speak(m.content, toSpeechLocale(m.language || detectClientLanguage(m.content, activeLang)));
  }

  const recording = voice.state === "RECORDING" || voice.state === "TRANSCRIBING";
  const hasChat = messages.length > 0;
  const firstName = (user?.full_name || "").split(" ")[0];
  /** Voice focus mode — chat blurs while mic is live */
  const voiceFocused = recording || speaking || loading;

  function onOrbClick() {
    if (speaking) {
      stop();
      setSpeakingId(null);
      return;
    }
    if (recording) {
      void voice.stop();
      return;
    }
    void voice.start();
  }

  const statusLabel = recording
    ? "Listening… speak naturally"
    : speaking
      ? "A.T.A. is speaking — tap to stop"
      : loading
        ? "Thinking…"
        : hasChat
          ? "Tap mic to talk again"
          : "Tap the mic and speak in any language";

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-background">
      <header
        className={cn(
          "relative z-30 flex shrink-0 items-center justify-between gap-3 border-b border-border/60 px-4 py-3 transition-all duration-500 md:px-6",
          voiceFocused && hasChat && "pointer-events-none blur-[2px] opacity-55",
        )}
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight">{title || "Talk"}</p>
          <p className="truncate text-[11px] text-muted">
            {caseTitle ? `Matter · ${caseTitle}` : "Voice-first · 13 Indian languages"}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (speaking) stop();
              setAutoSpeak((v) => {
                setAutoSpeakPref(!v);
                return !v;
              });
            }}
            title={autoSpeak ? "Voice replies on" : "Voice replies off"}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted hover:bg-surface-2 hover:text-foreground"
          >
            {autoSpeak ? <Volume2 className="h-3.5 w-3.5 text-accent" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{autoSpeak ? "Voice on" : "Voice off"}</span>
          </button>
          <button
            type="button"
            onClick={() => setChatMode((v) => !v)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition",
              chatMode ? "bg-accent/10 text-accent" : "text-muted hover:bg-surface-2 hover:text-foreground",
            )}
          >
            <Keyboard className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{chatMode ? "Chat on" : "Type instead"}</span>
          </button>
          <ThemeToggle className="md:hidden" />
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        {!hasChat ? (
          /* Empty voice stage */
          <div className="flex h-full flex-col items-center justify-center px-4">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 max-w-md text-center"
            >
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
                Awaaz · Tathya · Adhikar
              </p>
              <h1 className="mt-2 font-display text-[clamp(1.75rem,4vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.03em]">
                {firstName ? `Namaste, ${firstName}.` : "Namaste."}
                <br />
                <span className="text-accent">Just speak.</span>
              </h1>
            </motion.div>

            <VoiceOrb
              recording={recording}
              speaking={speaking}
              loading={loading}
              focused
              onClick={onOrbClick}
              size={140}
            />
            <p className="mt-2 text-sm font-medium text-muted">{statusLabel}</p>
            <AnimatePresence>
              {recording && voice.transcript && (
                <motion.p
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mx-auto mt-3 max-w-lg text-center text-[15px] italic text-foreground/85"
                >
                  “{voice.transcript}”
                </motion.p>
              )}
            </AnimatePresence>
            {(error || voice.error) && (
              <p className="mt-3 text-center text-xs text-danger">{error || voice.error}</p>
            )}
            {!chatMode && (
              <button
                type="button"
                onClick={() => setChatMode(true)}
                className="mt-8 text-xs font-medium text-muted underline-offset-4 hover:text-foreground hover:underline"
              >
                Prefer typing? Open chat
              </button>
            )}
          </div>
        ) : (
          /* Immersive single chat + floating center mic */
          <>
            <div
              ref={scrollRef}
              className={cn(
                "h-full overflow-y-auto transition-all duration-500 ease-out",
                voiceFocused
                  ? "pointer-events-none scale-[0.985] opacity-45 blur-[3.5px]"
                  : "opacity-100 blur-0",
              )}
            >
              <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-44 pt-5 md:px-6">
                {messages.map((m) =>
                  m.role === "user" ? (
                    <motion.div
                      key={m.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex justify-end"
                    >
                      <div className="max-w-[78%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-4 py-3 text-[15px] leading-relaxed text-primary-foreground shadow-soft">
                        {m.content}
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key={m.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex justify-start gap-3"
                    >
                      <LogoMark className="mt-1 h-8 w-8 shrink-0 rounded-lg" />
                      <div className="min-w-0 max-w-[85%]">
                        {m.structured?.kind === "clarification" ? (
                          <div className="rounded-2xl rounded-tl-md border border-accent/25 bg-accent/[0.06] px-4 py-3">
                            <p className="text-[15px] leading-relaxed">{m.content}</p>
                          </div>
                        ) : (
                          <div className="rounded-2xl rounded-tl-md border border-border bg-surface px-4 py-3.5 shadow-soft">
                            <div className="ata-prose">
                              <Markdown text={m.content} />
                            </div>
                            {m.citations && m.citations.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border/60 pt-3">
                                {m.citations.slice(0, 6).map((c, i) => (
                                  <SourceChip key={`${c.source_url}-${i}`} citation={c} index={i} />
                                ))}
                              </div>
                            )}
                            {typeof m.structured?.details === "string" && m.structured.details.trim() && (
                              <AnswerDetails details={m.structured.details} />
                            )}
                          </div>
                        )}
                        <div className="mt-1.5 flex gap-1">
                          <button
                            type="button"
                            onClick={() => speakMessage(m)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted hover:bg-surface-2 hover:text-foreground"
                          >
                            {speakingId === m.id ? (
                              <Square className="h-3 w-3 fill-current" />
                            ) : (
                              <Volume2 className="h-3.5 w-3.5" />
                            )}
                            {speakingId === m.id ? "Stop" : "Listen"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void navigator.clipboard?.writeText(m.content)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted hover:bg-surface-2 hover:text-foreground"
                          >
                            <Copy className="h-3.5 w-3.5" /> Copy
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ),
                )}
                {loading && <ThinkingSteps />}
              </div>
            </div>

            {/* Floating 3D mic — center of chat */}
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <div className="pointer-events-auto flex flex-col items-center">
                <VoiceOrb
                  recording={recording}
                  speaking={speaking}
                  loading={loading}
                  focused={voiceFocused}
                  onClick={onOrbClick}
                  size={112}
                />
                <motion.p
                  animate={{ opacity: voiceFocused ? 1 : 0.55 }}
                  className="mt-1 max-w-[200px] text-center text-xs font-medium text-muted"
                >
                  {statusLabel}
                </motion.p>
                <AnimatePresence>
                  {recording && voice.transcript && (
                    <motion.p
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="mt-2 max-w-xs rounded-xl bg-surface/90 px-3 py-2 text-center text-sm italic text-foreground shadow-elevated backdrop-blur-sm"
                    >
                      “{voice.transcript}”
                    </motion.p>
                  )}
                </AnimatePresence>
                {(error || voice.error) && (
                  <p className="mt-2 max-w-xs text-center text-xs text-danger">{error || voice.error}</p>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <AnimatePresence>
        {chatMode && (
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            className={cn(
              "relative z-30 shrink-0 border-t border-border bg-background/90 px-4 py-3 backdrop-blur-sm transition-all duration-500 md:px-6",
              voiceFocused && "pointer-events-none blur-[2px] opacity-40",
            )}
          >
            <form
              onSubmit={onSubmit}
              className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-border bg-surface p-2 shadow-elevated"
            >
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                autoFocus
                placeholder="Type your situation in any language…"
                className="max-h-36 min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2.5 text-[15px] outline-none placeholder:text-muted/70"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-30"
              >
                <ArrowUp className="h-4 w-4" strokeWidth={2.5} />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
