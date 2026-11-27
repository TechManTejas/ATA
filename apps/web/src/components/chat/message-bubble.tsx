"use client";

import type { Message } from "@ata/shared-types";
import { CitationCard } from "@/components/chat/citation-card";
import { cn } from "@/lib/utils";

export function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === "user";
  const structured = message.structured || {};
  const uncertainty = typeof structured.uncertainty === "string" ? structured.uncertainty : null;
  const clarification = structured.kind === "clarification";

  return (
    <div className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-3xl rounded-2xl px-4 py-3 text-sm leading-relaxed",
          isUser ? "bg-primary text-primary-foreground" : "border border-border bg-card shadow-soft",
        )}
      >
        {!isUser && clarification && (
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-accent">
            Clarification needed
          </p>
        )}
        <div className="whitespace-pre-wrap">{message.content}</div>
        {!isUser && uncertainty && (
          <div className="mt-3 rounded-lg bg-accent-soft/60 px-3 py-2 text-xs text-foreground">
            {uncertainty}
          </div>
        )}
        {!isUser && message.citations && message.citations.length > 0 && (
          <div className="mt-4 grid gap-2">
            {message.citations.map((c, idx) => (
              <CitationCard key={`${c.source_url}-${idx}`} citation={c} />
            ))}
          </div>
        )}
        {!isUser && (
          <p className="mt-3 text-[11px] text-muted">
            General legal information only — not a substitute for professional legal advice.
          </p>
        )}
      </div>
    </div>
  );
}
