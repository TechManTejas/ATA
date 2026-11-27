"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ChevronRight, MapPin, MessageSquare, Mic, Search, Trash2 } from "lucide-react";
import { SUPPORTED_LANGUAGES, type Conversation } from "@ata/shared-types";
import { api } from "@/lib/api";
import { notifyConversationsChanged } from "@/lib/events";
import { buttonVariants } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";

function langName(code?: string | null) {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code)?.native || code?.toUpperCase() || "";
}

function bucket(date: Date) {
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  if (days < 1) return "Today";
  if (days < 2) return "Yesterday";
  if (days < 7) return "This week";
  if (days < 30) return "This month";
  return "Earlier";
}

export default function HistoryPage() {
  const [items, setItems] = useState<Conversation[] | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();

  async function load() {
    try {
      const res = await api.listConversations();
      setItems(res.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
      setItems([]);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function remove(id: string) {
    const title = items?.find((c) => c.id === id)?.title;
    const ok = await confirm({
      title: "Delete this conversation?",
      description: `${title ? `"${title}" ` : "This conversation "}and all its messages will be permanently removed.`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    setItems((cur) => cur?.filter((c) => c.id !== id) ?? null);
    await api.deleteConversation(id).catch(() => undefined);
    notifyConversationsChanged();
  }

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = (items || []).filter((c) => !q || c.title.toLowerCase().includes(q) || (c.jurisdiction || "").toLowerCase().includes(q));
    const map = new Map<string, Conversation[]>();
    for (const c of filtered) {
      const key = bucket(new Date(c.updated_at));
      map.set(key, [...(map.get(key) || []), c]);
    }
    return [...map.entries()];
  }, [items, query]);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-5 py-8 md:px-8 md:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">History</h1>
            <p className="mt-1.5 text-sm text-muted">Every conversation, searchable. Delete anything, anytime.</p>
          </div>
          <Link href={`/talk?new=${Date.now()}`} className={buttonVariants({ size: "sm" })}>
            <Mic className="h-3.5 w-3.5" /> New conversation
          </Link>
        </div>

        <div className="relative mt-7">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations or places…"
            className="h-12 w-full rounded-2xl border border-border bg-surface pl-10 pr-4 text-sm shadow-soft outline-none transition placeholder:text-muted/70 focus:border-accent focus:ring-4 focus:ring-accent/15"
          />
        </div>

        {error && <p className="mt-4 text-sm text-danger">{error}</p>}

        {items === null ? (
          <div className="mt-8 space-y-2.5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-[72px] animate-pulse rounded-2xl bg-surface-2" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="mt-10 flex flex-col items-center rounded-2xl border border-dashed border-border bg-surface/50 px-6 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-accent">
              <MessageSquare className="h-6 w-6" />
            </span>
            <p className="mt-4 font-display text-lg font-bold">No conversations yet</p>
            <p className="mt-1 max-w-xs text-sm text-muted">Ask your first question. It will be saved here so you can come back to it.</p>
            <Link href="/talk" className={buttonVariants({ variant: "accent", className: "mt-6" })}>
              <Mic className="h-4 w-4" /> Start talking
            </Link>
          </div>
        ) : groups.length === 0 ? (
          <p className="mt-10 text-center text-sm text-muted">No conversations match “{query}”.</p>
        ) : (
          <div className="mt-8 space-y-8">
            {groups.map(([label, list]) => (
              <section key={label}>
                <p className="mb-2.5 px-1 label-mono text-muted">{label}</p>
                <div className="space-y-2">
                  {list.map((c, i) => (
                    <motion.div
                      key={c.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.03 }}
                      className="group flex items-center gap-3 rounded-2xl border border-border/80 bg-surface p-3 pr-2 shadow-soft transition hover:border-accent/40"
                    >
                      <Link href={`/talk?c=${c.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted transition group-hover:bg-accent/10 group-hover:text-accent">
                          <MessageSquare className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-semibold">{c.title}</span>
                          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                            {new Date(c.updated_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                            {c.language && (
                              <span className="rounded-full bg-surface-2 px-2 py-0.5 font-medium text-foreground/70">{langName(c.language)}</span>
                            )}
                            {c.jurisdiction && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-accent-soft px-2 py-0.5 font-medium text-accent">
                                <MapPin className="h-3 w-3" /> {c.jurisdiction}
                              </span>
                            )}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted/50 transition group-hover:translate-x-0.5 group-hover:text-accent" />
                      </Link>
                      <button
                        type="button"
                        aria-label="Delete conversation"
                        onClick={() => void remove(c.id)}
                        className="rounded-xl p-2.5 text-muted/60 transition hover:bg-danger/10 hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </motion.div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
