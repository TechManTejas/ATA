"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, ChevronRight, Loader2, MapPin, Plus } from "lucide-react";
import type { Case } from "@ata/shared-types";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";

export default function CasesPage() {
  const router = useRouter();
  const [items, setItems] = useState<Case[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [jurisdiction, setJurisdiction] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const list = await api.listCases();
      setItems(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load cases");
      setItems([]);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const created = await api.createCase({
        title: title.trim(),
        jurisdiction: jurisdiction.trim() || undefined,
      });
      setTitle("");
      setJurisdiction("");
      setCreating(false);
      router.push(`/cases/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create case");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl px-5 py-8 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label-mono text-muted">Research & analysis</p>
            <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight md:text-4xl">Cases</h1>
            <p className="mt-2 max-w-xl text-sm text-muted">
              Create a case, upload reports and evidence (PDF or images), get sections and articles, then talk about it by voice.
            </p>
          </div>
          <Button onClick={() => setCreating((v) => !v)} className="shrink-0">
            <Plus className="h-4 w-4" /> New case
          </Button>
        </div>

        {creating && (
          <form onSubmit={onCreate} className="mt-6 rounded-2xl border border-border bg-surface p-5 shadow-soft">
            <Field label="Case title">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. FIR refused — Pune"
                autoFocus
                required
              />
            </Field>
            <div className="mt-3">
              <Field label="Jurisdiction (optional)">
                <Input
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  placeholder="Maharashtra, Delhi, …"
                />
              </Field>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setCreating(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={busy || !title.trim()}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create"}
              </Button>
            </div>
          </form>
        )}

        {error && <p className="mt-4 text-sm text-danger">{error}</p>}

        <div className="mt-8 space-y-2">
          {items === null && (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading cases…
            </div>
          )}
          {items && items.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center">
              <Briefcase className="mx-auto h-8 w-8 text-muted" />
              <p className="mt-3 font-display text-lg font-semibold">No cases yet</p>
              <p className="mt-1 text-sm text-muted">Start with a matter you need to research or fight.</p>
            </div>
          )}
          {items?.map((c) => (
            <Link
              key={c.id}
              href={`/cases/${c.id}`}
              className="group flex items-center gap-4 rounded-2xl border border-border/80 bg-surface px-4 py-4 shadow-soft transition hover:border-accent/40"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <Briefcase className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{c.title}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  {c.jurisdiction && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {c.jurisdiction}
                    </span>
                  )}
                  <span>
                    {c.document_count} document{c.document_count === 1 ? "" : "s"}
                  </span>
                  <span className="uppercase tracking-wide">{c.status}</span>
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted transition group-hover:text-accent" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
