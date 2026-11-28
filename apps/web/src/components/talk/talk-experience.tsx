"use client";

import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  Gavel,
  Landmark,
  Mic,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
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

const SUGGESTIONS = [
  { icon: Landmark, label: "Salary not paid", text: "My employer hasn't paid my salary for 2 months. What can I do?" },
  { icon: ShieldCheck, label: "FIR refused", text: "पुलिस ने मेरी FIR दर्ज करने से मना कर दिया, मैं क्या करूँ?" },
  { icon: Scale, label: "Deposit withheld", text: "माझ्या घरमालकाने डिपॉझिट परत दिले नाही, मी काय करू?" },
  { icon: Gavel, label: "Rights on arrest", text: "What are my rights if the police arrest me?" },
];

const THINKING_STEPS = ["Understanding your situation", "Checking Constitution & statutes", "Searching live official sources", "Drafting a clear answer"];

function ThinkingSteps() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep((s) => Math.min(s + 1, THINKING_STEPS.length - 1)), 1800);
    return () => clearInterval(t);
  }, []);
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
      <LogoMark className="h-8 w-8 rounded-lg" />
      <div className="min-w-0 flex-1 rounded-2xl border border-border/70 bg-surface/80 px-4 py-3 shadow-soft">
        <div className="space-y-2">
          {THINKING_STEPS.map((label, i) => (
            <div
              key={label}
              className={cn(
                "flex items-center gap-2.5 text-[13px] transition-all duration-500",
                i < step ? "text-muted" : i === step ? "font-semibold text-foreground" : "text-muted/40",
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
    </motion.div>
  );
}

function VoiceOrb({
  size,
  recording,
  speaking,
  loading,
  onClick,
}: {
  size: "lg" | "sm";
  recording: boolean;
  speaking: boolean;
  loading: boolean;
  onClick: () => void;
}) {
  const lg = size === "lg";
  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center",
        lg ? "h-32 w-32 [@media(max-height:760px)]:h-24 [@media(max-height:760px)]:w-24" : "h-14 w-14",
      )}
    >
      {(recording || speaking) && (
        <>
          <span className="ata-pulse-ring absolute inset-0 rounded-full border-2 border-accent/40" />
          <span className="ata-pulse-ring absolute -inset-3 rounded-full border border-accent/20" style={{ animationDelay: "0.45s" }} />
        </>
      )}
      {lg && (
        <>
          <span className="absolute inset-0 rounded-full border border-border" />
          <span className="absolute inset-[14px] rounded-full border border-accent/25" />
          {!recording && !speaking && !loading && <span className="ata-breathe absolute inset-[14px] rounded-full bg-accent/[0.07]" />}
        </>
      )}
      <button
        type="button"
        onClick={onClick}
        aria-label={speaking ? "Stop speaking" : recording ? "Stop listening" : "Start talking"}
        className={cn(
          "relative z-10 flex items-center justify-center rounded-full text-white transition-all duration-200",
          lg
            ? "h-20 w-20 shadow-ring [@media(max-height:760px)]:h-16 [@media(max-height:760px)]:w-16"
            : "h-12 w-12",
          recording
            ? "scale-105 bg-primary text-primary-foreground"
            : speaking
              ? "bg-accent hover:bg-primary hover:text-primary-foreground"
              : "bg-accent hover:brightness-110",
        )}
      >
        {recording || speaking ? (
          <Square className={cn("fill-current", lg ? "h-6 w-6" : "h-4 w-4")} />
        ) : loading ? (
          <span className="flex h-5 items-end gap-[3px]">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="ata-wave-bar h-5 w-[3px] rounded-full bg-current" style={{ animationDelay: `${i * 0.12}s` }} />
            ))}
          </span>
        ) : (
          <Mic className={lg ? "h-7 w-7" : "h-5 w-5"} strokeWidth={2} />
        )}
      </button>
    </div>
  );
}

function AssistantActions({
  message,
  speakingId,
  onSpeak,
}: {
  message: Message;
  speakingId: string | null;
  onSpeak: (m: Message) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const isSpeaking = speakingId === message.id;

  async function exportDoc(fmt: "docx" | "pdf") {
    setBusy(true);
    try {
      const details = typeof message.structured?.details === "string" ? message.structured.details : "";
      const res = await api.exportDocument({
        title: "A.T.A. answer",
        body_markdown: `${message.content}\n\n${details}`.trim(),
        citations: message.citations || [],
        format: fmt,
      });
      window.alert(
        `Submitted for review.\nID: ${res.review_id}\nIntegrity: ${res.integrity_score ?? "n/a"}\nApprove in Workspace → Review queue to download.`,
      );
    } finally {
      setBusy(false);
    }
  }

  const confidence =
    typeof message.structured?.confidence === "string"
      ? message.structured.confidence
      : typeof (message.structured?.citation_integrity as { confidence?: string } | undefined)?.confidence === "string"
        ? (message.structured?.citation_integrity as { confidence?: string }).confidence
        : null;
  const integrityScore = (message.structured?.citation_integrity as { integrity_score?: number } | undefined)
    ?.integrity_score;

  async function verify() {
    setBusy(true);
    try {
      const res = await api.verifyCitations(message.content, message.citations || []);
      const score = res.integrity_score;
      window.alert(
        `Citation check — score ${score ?? "n/a"}\nUnsupported: ${res.unsupported_count ?? "?"}\n${res.recommendation || ""}`,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1 text-muted">
      {confidence && (
        <span
          className={cn(
            "rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
            confidence === "high"
              ? "bg-success/15 text-success"
              : confidence === "medium"
                ? "bg-accent/15 text-accent"
                : "bg-danger/15 text-danger",
          )}
          title={integrityScore != null ? `Integrity ${integrityScore}` : undefined}
        >
          {confidence} confidence
          {integrityScore != null && integrityScore < 0.7 ? " · verify cites" : ""}
        </span>
      )}
      <button
        type="button"
        onClick={() => onSpeak(message)}
        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition hover:bg-surface-2 hover:text-foreground"
      >
        {isSpeaking ? <Square className="h-3 w-3 fill-current" /> : <Volume2 className="h-3.5 w-3.5" />}
        {isSpeaking ? "Stop" : "Listen"}
      </button>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(message.content);
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        }}
        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition hover:bg-surface-2 hover:text-foreground"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? "Copied" : "Copy"}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => void exportDoc("docx")}
        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition hover:bg-surface-2 hover:text-foreground"
      >
        Review & export
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => void verify()}
        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition hover:bg-surface-2 hover:text-foreground"
      >
        Verify cites
      </button>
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
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-muted transition hover:border-accent/40 hover:text-accent"
      >
        {open ? "Hide full explanation" : "Show full explanation"}
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-3 border-t border-border/60 pt-3">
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
  const [savedPrompts, setSavedPrompts] = useState<Array<{ id: string; title: string; body: string }>>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { speak, stop, speaking } = useTts();

  useEffect(() => {
    void api
      .listSavedPrompts()
      .then((p) => setSavedPrompts(p.slice(0, 6)))
      .catch(() => setSavedPrompts([]));
  }, []);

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
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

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
      ? "Speaking — tap to stop"
      : loading
        ? "Researching your answer"
        : "Tap to speak in any language";

  const firstName = (user?.full_name || "").split(" ")[0];

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden">
      <header className="relative z-10 flex shrink-0 items-center justify-between gap-3 border-b border-border/50 px-4 py-3 md:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <LogoMark className="h-8 w-8 md:hidden" />
          <div className="min-w-0">
            <p className="truncate font-display text-[15px] font-bold tracking-tight">{title || "New conversation"}</p>
            <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-success" />
              {caseTitle ? (
                <span className="truncate text-accent">Case · {caseTitle}</span>
              ) : (
                <span>Live legal research · 13 Indian languages</span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (speaking) stop();
              setAutoSpeak((v) => {
                setAutoSpeakPref(!v);
                return !v;
              });
            }}
            title={autoSpeak ? "Answers are read aloud" : "Answers are text only"}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-muted transition hover:text-foreground"
          >
            {autoSpeak ? <Volume2 className="h-3.5 w-3.5 text-accent" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{autoSpeak ? "Voice on" : "Voice off"}</span>
          </button>
          <ThemeToggle className="md:hidden" />
        </div>
      </header>

      {hasChat ? (
        <div ref={scrollRef} className="relative z-10 min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[760px] space-y-6 px-4 py-6 md:px-6">
            {messages.map((m) =>
              m.role === "user" ? (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="flex justify-end"
                >
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-lg bg-primary px-4 py-3 text-[15px] leading-relaxed text-primary-foreground shadow-soft">
                    {m.content}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="flex gap-3"
                >
                  <LogoMark className="mt-0.5 h-8 w-8 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    {m.structured?.kind === "clarification" ? (
                      <div className="rounded-2xl border border-accent/25 bg-accent/[0.06] px-4 py-3">
                        <p className="mb-1 flex items-center gap-1.5 label-mono text-accent">
                          <Sparkles className="h-3 w-3" /> Quick question
                        </p>
                        <p className="text-[15px] leading-relaxed text-foreground">{m.content}</p>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-border/70 bg-surface/80 px-4 py-3.5 shadow-soft backdrop-blur">
                        <Markdown text={m.content} />
                        {m.citations && m.citations.length > 0 && (
                          <div className="mt-4 border-t border-border/60 pt-3">
                            <p className="mb-2 flex items-center gap-1.5 label-mono text-muted">
                              <Search className="h-3 w-3" /> Sources
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {m.citations.slice(0, 6).map((c, i) => (
                                <SourceChip key={`${c.source_url}-${i}`} citation={c} index={i} />
                              ))}
                            </div>
                          </div>
                        )}
                        {typeof m.structured?.details === "string" && m.structured.details.trim() && (
                          <AnswerDetails details={m.structured.details} />
                        )}
                      </div>
                    )}
                    <AssistantActions message={m} speakingId={speakingId} onSpeak={speakMessage} />
                  </div>
                </motion.div>
              ),
            )}
            {loading && <ThinkingSteps />}
            <AnimatePresence>
              {recording && voice.transcript && (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-lg border border-dashed border-accent/50 bg-accent/10 px-4 py-3 text-[15px] text-foreground/80">
                    {voice.transcript}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-3">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="flex w-full max-w-2xl flex-col items-center text-center"
          >
            <span className="label-mono mb-3 inline-flex items-center gap-2 text-muted [@media(max-height:700px)]:hidden">
              <span className="h-1.5 w-1.5 bg-accent" /> Awaaz · Tathya · Adhikar
            </span>
            <h1 className="font-display text-[clamp(28px,5vh,48px)] font-semibold leading-[1.05] tracking-[-0.035em]">
              {firstName ? `Namaste, ${firstName}.` : "Namaste."}
              <br />
              <span className="text-accent">Know your rights.</span>
            </h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted [@media(max-height:760px)]:hidden">
              Speak or type in your language. A.T.A. asks what it needs, then answers with the Constitution, the right law and official links.
            </p>

            <div className="my-[3vh]">
              <VoiceOrb size="lg" recording={recording} speaking={speaking} loading={loading} onClick={onOrbClick} />
              <p className="mt-2 text-xs font-semibold text-muted">{statusLabel}</p>
              {recording && voice.transcript && (
                <p className="mx-auto mt-2 max-w-sm text-sm italic text-foreground/80">“{voice.transcript}”</p>
              )}
            </div>

            <div className="grid w-full gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((s, i) => {
                const Icon = s.icon;
                return (
                  <motion.button
                    key={s.label}
                    type="button"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 + i * 0.06 }}
                    onClick={() => void send(s.text)}
                    className="group flex items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 text-left transition hover:border-accent"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent transition group-hover:bg-accent group-hover:text-accent-foreground">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{s.label}</span>
                      <span className="mt-0.5 line-clamp-1 block text-xs text-muted [@media(max-height:600px)]:hidden">{s.text}</span>
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        </div>
      )}

      <div className="relative z-10 shrink-0 px-4 pb-3 pt-2 md:px-6 md:pb-5">
        <div className="mx-auto w-full max-w-[760px]">
          {(error || voice.error) && (
            <p className="mb-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-center text-xs text-danger">
              {error || voice.error}
            </p>
          )}
          {savedPrompts.length > 0 && (
            <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
              {savedPrompts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setInput(p.body)}
                  className="shrink-0 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-muted transition hover:border-accent/40 hover:text-accent"
                >
                  {p.title}
                </button>
              ))}
            </div>
          )}
          <form
            onSubmit={onSubmit}
            className="flex items-end gap-2 rounded-2xl border border-border bg-surface p-1.5 shadow-elevated transition focus-within:border-accent/50"
          >
            {hasChat && (
              <VoiceOrb size="sm" recording={recording} speaking={speaking} loading={loading} onClick={onOrbClick} />
            )}
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={recording ? "Listening…" : "Describe your situation in any language…"}
              className={cn(
                "max-h-40 min-h-[48px] flex-1 resize-none bg-transparent py-3 text-[15px] leading-6 outline-none placeholder:text-muted/70",
                hasChat ? "px-1" : "px-4",
              )}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send"
              className="mb-1 mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition enabled:hover:scale-105 disabled:opacity-30"
            >
              <ArrowUp className="h-4 w-4" strokeWidth={2.5} />
            </button>
          </form>
          <p className="mt-2 text-center text-[11px] text-muted [@media(max-height:600px)]:hidden">
            {hasChat ? statusLabel + " · " : ""}General legal information, not a substitute for a lawyer.
          </p>
        </div>
      </div>
    </div>
  );
}
