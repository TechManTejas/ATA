"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  BookOpen,
  Gavel,
  Loader2,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
  Workflow,
} from "lucide-react";
import type { DraftTemplate, PlaybookSummary } from "@ata/shared-types";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Markdown } from "@/components/chat/markdown";
import { WorkspaceTools } from "@/components/workspace/workspace-tools";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "research", label: "Deep research", icon: Search },
  { id: "precedents", label: "Precedents", icon: Gavel },
  { id: "treatment", label: "Treatment", icon: ShieldAlert },
  { id: "playbooks", label: "Playbooks", icon: Workflow },
  { id: "draft", label: "Drafting", icon: BookOpen },
  { id: "workspace", label: "Workspace", icon: Sparkles },
] as const;

type TabId = (typeof TABS)[number]["id"];

export default function ResearchPage() {
  const [tab, setTab] = useState<TabId>("research");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);

  const [query, setQuery] = useState("");
  const [jurisdiction, setJurisdiction] = useState("India");
  const [facts, setFacts] = useState("");
  const [issue, setIssue] = useState("");
  const [citation, setCitation] = useState("Lalita Kumari v. Govt. of U.P., (2014) 2 SCC 1");
  const [playbooks, setPlaybooks] = useState<PlaybookSummary[]>([]);
  const [activePlaybook, setActivePlaybook] = useState<Record<string, unknown> | null>(null);
  const [templates, setTemplates] = useState<DraftTemplate[]>([]);
  const [templateId, setTemplateId] = useState("sp_complaint");
  const [draftFacts, setDraftFacts] = useState("");

  useEffect(() => {
    void api.listPlaybooks().then(setPlaybooks).catch(() => setPlaybooks([]));
    void api.listDraftTemplates().then((t) => {
      setTemplates(t);
      if (t[0]) setTemplateId(t[0].id);
    });
  }, []);

  async function runResearch(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setResult(await api.deepResearch(query, jurisdiction || undefined));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Research failed");
    } finally {
      setBusy(false);
    }
  }

  async function runPrecedents(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setResult(await api.findPrecedents(facts, issue || undefined, jurisdiction || undefined));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Precedent search failed");
    } finally {
      setBusy(false);
    }
  }

  async function runTreatment(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setResult(await api.treatmentCheck(citation));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Treatment check failed");
    } finally {
      setBusy(false);
    }
  }

  async function openPlaybook(id: string) {
    setBusy(true);
    setError(null);
    try {
      setActivePlaybook(await api.getPlaybook(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load playbook");
    } finally {
      setBusy(false);
    }
  }

  async function runDraft(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setResult(
        await api.draftDocument({
          template_id: templateId,
          facts: draftFacts,
          jurisdiction: jurisdiction || undefined,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Drafting failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      <div className="mx-auto w-full max-w-5xl px-5 py-8 md:px-8">
        <p className="label-mono text-muted">Professional research</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight md:text-4xl">Research lab</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Deep research with pin cites, precedents, treatment checks, matter playbooks, and first-draft generation —
          India-first (BNS / BNSS / BSA).
        </p>

        <div className="mt-6 flex flex-wrap gap-1.5 border-b border-border pb-3">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setResult(null);
                  setError(null);
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                  tab === t.id ? "bg-accent/10 text-accent" : "text-muted hover:bg-surface-2 hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
            {tab === "research" && (
              <form onSubmit={runResearch} className="space-y-3">
                <Field label="Legal question">
                  <Textarea value={query} onChange={(e) => setQuery(e.target.value)} rows={5} required placeholder="e.g. Remedies when police refuse FIR in Maharashtra" />
                </Field>
                <Field label="Jurisdiction">
                  <Input value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} placeholder="India / Maharashtra / Delhi…" />
                </Field>
                <Button type="submit" disabled={busy || !query.trim()}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  Run deep research
                </Button>
              </form>
            )}

            {tab === "precedents" && (
              <form onSubmit={runPrecedents} className="space-y-3">
                <Field label="Issue (optional)">
                  <Input value={issue} onChange={(e) => setIssue(e.target.value)} placeholder="Mandatory FIR registration" />
                </Field>
                <Field label="Facts">
                  <Textarea value={facts} onChange={(e) => setFacts(e.target.value)} rows={6} required placeholder="Describe the factual matrix…" />
                </Field>
                <Field label="Jurisdiction">
                  <Input value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} />
                </Field>
                <Button type="submit" disabled={busy || facts.trim().length < 10}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gavel className="h-4 w-4" />}
                  Find precedents
                </Button>
              </form>
            )}

            {tab === "treatment" && (
              <form onSubmit={runTreatment} className="space-y-3">
                <Field label="Citation">
                  <Input value={citation} onChange={(e) => setCitation(e.target.value)} required />
                </Field>
                <p className="text-xs text-muted">
                  Shepardize-style check via grounded research — always verify on SCI / High Court portals.
                </p>
                <Button type="submit" disabled={busy || !citation.trim()}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldAlert className="h-4 w-4" />}
                  Check treatment
                </Button>
              </form>
            )}

            {tab === "playbooks" && (
              <div className="space-y-2">
                {playbooks.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => void openPlaybook(p.id)}
                    className="w-full rounded-xl border border-border px-4 py-3 text-left transition hover:border-accent/40"
                  >
                    <p className="text-sm font-semibold">{p.title}</p>
                    <p className="mt-0.5 text-xs text-muted">{p.summary}</p>
                  </button>
                ))}
              </div>
            )}

            {tab === "draft" && (
              <form onSubmit={runDraft} className="space-y-3">
                <Field label="Template">
                  <Select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Facts / instructions">
                  <Textarea value={draftFacts} onChange={(e) => setDraftFacts(e.target.value)} rows={6} required />
                </Field>
                <Field label="Jurisdiction">
                  <Input value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} />
                </Field>
                <Button type="submit" disabled={busy || !draftFacts.trim()}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookOpen className="h-4 w-4" />}
                  Generate draft
                </Button>
              </form>
            )}

            {tab === "workspace" && (
              <WorkspaceTools
                onInsertPrompt={(text) => {
                  setTab("draft");
                  setDraftFacts(text);
                }}
              />
            )}
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
            <p className="flex items-center gap-2 label-mono text-muted">
              <Scale className="h-3.5 w-3.5" /> Output
            </p>
            {error && <p className="mt-3 text-sm text-danger">{error}</p>}
            {!error && !result && !activePlaybook && (
              <p className="mt-6 text-sm text-muted">Results appear here with pin cites, steps, and disclaimers.</p>
            )}
            {tab === "playbooks" && activePlaybook && <PlaybookView data={activePlaybook} />}
            {result && tab !== "playbooks" && <ResultView data={result} tab={tab} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function PlaybookView({ data }: { data: Record<string, unknown> }) {
  const steps = (data.steps as { title: string; detail: string; citations?: string[] }[]) || [];
  const checklist = (data.checklist as string[]) || [];
  return (
    <div className="mt-4 space-y-4">
      <h2 className="font-display text-xl font-semibold">{String(data.title || "")}</h2>
      <p className="text-sm text-muted">{String(data.summary || "")}</p>
      <ol className="space-y-3">
        {steps.map((s, i) => (
          <li key={s.title} className="rounded-xl border border-border/70 p-3">
            <p className="text-sm font-semibold">
              {i + 1}. {s.title}
            </p>
            <p className="mt-1 text-sm text-muted">{s.detail}</p>
            {s.citations?.length ? (
              <p className="mt-2 text-xs text-accent">{s.citations.join(" · ")}</p>
            ) : null}
          </li>
        ))}
      </ol>
      {checklist.length > 0 && (
        <div>
          <p className="label-mono text-muted">Checklist</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {checklist.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ResultView({ data, tab }: { data: Record<string, unknown>; tab: TabId }) {
  if (tab === "draft" && data.body_markdown) {
    return (
      <div className="mt-4 space-y-3">
        <h2 className="font-display text-lg font-semibold">{String(data.title || "Draft")}</h2>
        <div className="ata-prose text-sm">
          <Markdown text={String(data.body_markdown)} />
        </div>
        {Array.isArray(data.placeholders) && data.placeholders.length > 0 && (
          <p className="text-xs text-muted">Fill in: {(data.placeholders as string[]).join(", ")}</p>
        )}
        <p className="text-xs text-muted">{String(data.disclaimer || "")}</p>
      </div>
    );
  }

  if (tab === "treatment") {
    return (
      <div className="mt-4 space-y-3 text-sm">
        <p>
          <span className="font-semibold">Status:</span>{" "}
          <span className="text-accent">{String(data.status || "unknown")}</span>
        </p>
        <p>{String(data.practice_note || data.summary || "")}</p>
        <ul className="space-y-2">
          {((data.signals as { label: string; note: string }[]) || []).map((s, i) => (
            <li key={i} className="rounded-lg border border-border/70 px-3 py-2">
              <span className="font-semibold capitalize">{s.label}</span> — {s.note}
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">{String(data.disclaimer || "")}</p>
      </div>
    );
  }

  if (tab === "precedents") {
    const precedents = (data.precedents as { case: string; citation: string; holding: string; similarity?: string; how_to_use?: string }[]) || [];
    return (
      <div className="mt-4 space-y-3">
        <p className="text-sm text-muted">{String(data.issue_framed || "")}</p>
        {precedents.map((p) => (
          <div key={p.citation + p.case} className="rounded-xl border border-border/70 p-3 text-sm">
            <p className="font-semibold">{p.case}</p>
            <p className="text-xs text-accent">{p.citation}</p>
            <p className="mt-1 text-muted">{p.holding}</p>
            {p.how_to_use && <p className="mt-1 text-xs">Use: {p.how_to_use}</p>}
          </div>
        ))}
      </div>
    );
  }

  const pinCites = (data.pin_cites as { authority: string; pin?: string; proposition?: string; confidence?: string }[]) || [];
  return (
    <div className="mt-4 space-y-4 text-sm">
      {data.issue ? <p className="font-semibold">{String(data.issue)}</p> : null}
      <p className="leading-relaxed text-foreground/90">{String(data.summary || "")}</p>
      {pinCites.length > 0 && (
        <div>
          <p className="label-mono text-muted">Pin cites</p>
          <ul className="mt-2 space-y-2">
            {pinCites.map((c, i) => (
              <li key={i} className="rounded-lg border border-border/70 px-3 py-2">
                <span className="font-semibold text-accent">{c.authority}</span>
                {c.pin ? <span className="text-muted"> · {c.pin}</span> : null}
                {c.proposition && <p className="mt-0.5 text-muted">{c.proposition}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {Array.isArray(data.procedure) && (
        <div>
          <p className="label-mono text-muted">Procedure</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            {(data.procedure as string[]).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
      )}
      {data.uncertainty ? <p className="text-xs text-muted">Uncertainty: {String(data.uncertainty)}</p> : null}
      <p className="text-xs text-muted">{String(data.disclaimer || "")}</p>
    </div>
  );
}
