"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Loader2, Mic, Send, Square } from "lucide-react";
import type { ConversationMode, Message } from "@ata/shared-types";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MessageBubble } from "@/components/chat/message-bubble";
import { useVoiceSession } from "@/hooks/use-voice-session";

export function ConversationView({
  mode,
  conversationId,
  onConversationCreated,
}: {
  mode: ConversationMode;
  conversationId?: string;
  onConversationCreated?: (id: string) => void;
}) {
  const [id, setId] = useState(conversationId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const voice = useVoiceSession({
    conversationId: id,
    onConfirmedTranscript: (text) => setInput(text),
  });

  useEffect(() => {
    if (!conversationId) return;
    setId(conversationId);
    void (async () => {
      try {
        const detail = await api.getConversation(conversationId);
        setMessages(detail.messages);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load conversation");
      }
    })();
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function ensureConversation() {
    if (id) return id;
    const conv = await api.createConversation(mode);
    setId(conv.id);
    onConversationCreated?.(conv.id);
    return conv.id;
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || loading) return;
    setError(null);
    setLoading(true);
    setInput("");
    const optimistic: Message = {
      id: `tmp-${Date.now()}`,
      role: "user",
      content,
      created_at: new Date().toISOString(),
    };
    setMessages((m) => [...m, optimistic]);
    try {
      const convId = await ensureConversation();
      const reply = await api.sendMessage(convId, content);
      setMessages((m) => [
        ...m.filter((x) => x.id !== optimistic.id),
        { ...optimistic, id: `u-${Date.now()}` },
        reply,
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send");
      setMessages((m) => m.filter((x) => x.id !== optimistic.id));
      setInput(content);
    } finally {
      setLoading(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    await send(input);
  }

  return (
    <div className="flex h-[calc(100vh-9rem)] flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto pr-1">
        {messages.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border bg-card/50 p-6 text-sm text-muted">
            Describe your situation in your own words — Hindi, English, Hinglish, or another supported
            language. A.T.A. will ask one clarifying question at a time when facts are missing.
          </div>
        )}
        {messages.map((m) => (
          <MessageBubble key={m.id} message={m} />
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {voice.state === "AWAITING_CONFIRMATION" && (
        <div className="mb-3 rounded-xl border border-border bg-card p-3 text-sm">
          <p className="font-medium">Confirm transcript</p>
          <p className="mt-1 text-muted">{voice.transcript}</p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={() => void voice.confirm()}>
              Confirm
            </Button>
            <Button size="sm" variant="outline" onClick={() => void voice.reject()}>
              Re-record
            </Button>
          </div>
        </div>
      )}

      {error && <p className="mb-2 text-sm text-danger">{error}</p>}
      {voice.error && <p className="mb-2 text-sm text-danger">{voice.error}</p>}

      <form onSubmit={onSubmit} className="mt-2 flex items-end gap-2">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your question… or use the mic"
          className="min-h-[56px] flex-1"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
        />
        <Button
          type="button"
          variant={voice.state === "RECORDING" ? "accent" : "outline"}
          size="icon"
          onClick={() => (voice.state === "RECORDING" ? void voice.stop() : void voice.start())}
          title="Voice input"
        >
          {voice.state === "RECORDING" ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </Button>
        <Button type="submit" size="icon" disabled={loading || !input.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </form>
      <p className="mt-2 text-[11px] text-muted">
        Voice state: {voice.state}. Text remains available if microphone or speech providers fail.
      </p>
    </div>
  );
}
