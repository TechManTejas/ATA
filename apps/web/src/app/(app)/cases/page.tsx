"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, ChevronRight, Loader2, Plus } from "lucide-react";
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
    <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-background">
      <header className="shrink-0 border-b border-border bg-surface px-5 py-5 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted">Vault</p>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-[-0.02em] md:text-3xl">Cases</h1>
            <p className="mt-1 max-w-xl text-sm text-muted">
              Matters with research, drafting, vault analysis, and sources — one workspace each.
            </p>
          </div>
          <Button onClick={() => setCreating((v) => !v)} className="shrink-0 rounded-full">
            <Plus className="h-4 w-4" /> New case
          </Button>
        </div>
      </header>

      <div className="mx-auto w-full max-w-5xl flex-1 px-5 py-6 md:px-8">
        {creating && (
          <form onSubmit={onCreate} className="mb-6 rounded-xl border border-border bg-surface p-5 shadow-soft">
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

        {error && <p className="mb-4 text-sm text-danger">{error}</p>}

        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-2/50 text-[11px] uppercase tracking-[0.08em] text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Matter</th>
                <th className="hidden px-4 py-3 font-medium sm:table-cell">Jurisdiction</th>
                <th className="px-4 py-3 font-medium">Docs</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">Status</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody>
              {items === null && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-muted">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading cases…
                    </span>
                  </td>
                </tr>
              )}
              {items && items.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-14 text-center">
                    <Briefcase className="mx-auto h-7 w-7 text-muted" />
                    <p className="mt-3 font-semibold">No cases yet</p>
                    <p className="mt-1 text-sm text-muted">Create a matter to open the command center.</p>
                  </td>
                </tr>
              )}
              {items?.map((c) => (
                <tr key={c.id} className="border-b border-border/70 last:border-0 hover:bg-surface-2/40">
                  <td className="px-4 py-3">
                    <Link href={`/cases/${c.id}`} className="font-medium hover:text-accent">
                      {c.title}
                    </Link>
                  </td>
                  <td className="hidden px-4 py-3 text-muted sm:table-cell">{c.jurisdiction || "—"}</td>
                  <td className="px-4 py-3 tabular-nums text-muted">{c.document_count}</td>
                  <td className="hidden px-4 py-3 uppercase tracking-wide text-muted md:table-cell">{c.status}</td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/cases/${c.id}`} className="inline-flex text-muted hover:text-accent">
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
