"use client";

import { FormEvent, useEffect, useState } from "react";
import { Download, Loader2, Plus, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Prompt = {
  id: string;
  title: string;
  body: string;
  category: string;
  language: string;
};

export function WorkspaceTools({
  caseId,
  onInsertPrompt,
}: {
  caseId?: string;
  onInsertPrompt?: (body: string) => void;
}) {
  const [tab, setTab] = useState<"prompts" | "meeting" | "voice" | "aid" | "audit" | "export" | "reviews">("prompts");
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<string | null>(null);
  const [reviews, setReviews] = useState<
    Array<{ id: string; kind: string; status: string; integrity_score?: number | null; title?: string | null }>
  >([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [transcript, setTranscript] = useState("");
  const [jurisdiction, setJurisdiction] = useState("Maharashtra");
  const [exportMd, setExportMd] = useState("");
  const [audit, setAudit] = useState<Array<{ action: string; created_at: string; meta?: Record<string, unknown> }>>([]);
  const [aid, setAid] = useState<Record<string, unknown> | null>(null);
  const [portals, setPortals] = useState<Array<{ name: string; url: string; kind: string }>>([]);

  async function refreshPrompts() {
    const list = await api.listSavedPrompts();
    setPrompts(list);
  }

  useEffect(() => {
    void refreshPrompts().catch(() => setPrompts([]));
  }, []);

  useEffect(() => {
    if (tab === "reviews") {
      void api
        .listReviews()
        .then(setReviews)
        .catch(() => setReviews([]));
    }
    if (tab === "aid") {
      void api.legalAid(jurisdiction).then(setAid).catch(() => setAid(null));
      void api.listPortals(jurisdiction).then(setPortals).catch(() => setPortals([]));
    }
    if (tab === "audit") {
      void api.listAudit(40).then(setAudit).catch(() => setAudit([]));
    }
  }, [tab, jurisdiction]);

  async function savePrompt(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.createSavedPrompt({ title, body, category: "firm", language: "en", is_shared_firm: true });
      setTitle("");
      setBody("");
      await refreshPrompts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function runMeeting(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.analyseMeeting({
        transcript,
        title: "Client call",
        case_id: caseId,
        language: "en",
      });
      setOut(JSON.stringify(res.analysis || res, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Meeting analysis failed");
    } finally {
      setBusy(false);
    }
  }

  async function runVoiceDraft(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.voiceDraft({
        transcript,
        template_id: "legal_notice",
        language: "en",
        case_id: caseId,
        jurisdiction,
      });
      setOut(String(res.body_markdown || JSON.stringify(res, null, 2)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Voice draft failed");
    } finally {
      setBusy(false);
    }
  }

  async function runExport(fmt: "docx" | "pdf") {
    setBusy(true);
    setError(null);
    try {
      const res = await api.exportDocument({
        title: "A.T.A. export",
        body_markdown: exportMd,
        format: fmt,
        case_id: caseId,
      });
      setOut(
        `Submitted for review ${res.review_id}\nStatus: ${res.status}\nIntegrity: ${res.integrity_score ?? "n/a"}\n${res.message || ""}`,
      );
      setTab("reviews");
      const list = await api.listReviews();
      setReviews(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  async function verifySample() {
    setBusy(true);
    setError(null);
    try {
      const res = await api.verifyCitations(exportMd || transcript || "Art. 21 protects life and liberty.");
      setOut(JSON.stringify(res, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verify failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
      <p className="label-mono text-muted">Workspace</p>
      <h2 className="mt-1 font-display text-lg font-semibold">Prompts · voice · aid · export</h2>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {(
          [
            ["prompts", "Saved prompts"],
            ["meeting", "Meeting notes"],
            ["voice", "Voice draft"],
            ["aid", "DLSA / portals"],
            ["export", "Export"],
            ["reviews", "Review queue"],
            ["audit", "Audit log"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              setOut(null);
              setError(null);
            }}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
              tab === id ? "bg-accent/10 text-accent" : "text-muted hover:bg-surface-2"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {tab === "prompts" && (
          <>
            <div className="space-y-2">
              {prompts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onInsertPrompt?.(p.body)}
                  className="w-full rounded-xl border border-border px-3 py-2 text-left text-sm transition hover:border-accent/40"
                >
                  <span className="font-semibold">{p.title}</span>
                  <span className="mt-0.5 block text-xs text-muted line-clamp-2">{p.body}</span>
                </button>
              ))}
            </div>
            <form onSubmit={savePrompt} className="space-y-2 border-t border-border pt-3">
              <Field label="New prompt title">
                <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
              </Field>
              <Field label="Prompt body">
                <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} required />
              </Field>
              <Button type="submit" size="sm" disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Save firm prompt
              </Button>
            </form>
          </>
        )}

        {tab === "meeting" && (
          <form onSubmit={runMeeting} className="space-y-2">
            <Field label="Call / meeting transcript">
              <Textarea value={transcript} onChange={(e) => setTranscript(e.target.value)} rows={6} required />
            </Field>
            <Button type="submit" size="sm" disabled={busy || transcript.trim().length < 20}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Extract issues & follow-ups"}
            </Button>
          </form>
        )}

        {tab === "voice" && (
          <form onSubmit={runVoiceDraft} className="space-y-2">
            <Field label="Dictated text">
              <Textarea
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                rows={5}
                required
                placeholder="Dictate: Please send a notice to my employer for two months unpaid salary…"
              />
            </Field>
            <Field label="Jurisdiction">
              <Input value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} />
            </Field>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Draft from voice"}
            </Button>
          </form>
        )}

        {tab === "aid" && (
          <div className="space-y-3 text-sm">
            <Field label="Jurisdiction">
              <Input value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} />
            </Field>
            {aid && (
              <>
                <p className="font-semibold">{String(aid.title || "Legal aid")}</p>
                <ol className="list-decimal space-y-1 pl-5 text-muted">
                  {((aid.steps as string[]) || []).map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </>
            )}
            <div className="flex flex-wrap gap-2">
              {portals.map((p) => (
                <a
                  key={p.url}
                  href={p.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-md border border-border px-2 py-1 text-xs text-accent hover:bg-accent/5"
                >
                  {p.name}
                </a>
              ))}
            </div>
          </div>
        )}

        {tab === "export" && (
          <div className="space-y-2">
            <Field label="Markdown to export (with footnotes from citations)">
              <Textarea value={exportMd} onChange={(e) => setExportMd(e.target.value)} rows={6} required />
            </Field>
            <p className="text-xs text-muted">Exports require human approval before download.</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" disabled={busy || !exportMd.trim()} onClick={() => void runExport("docx")}>
                <Download className="h-4 w-4" /> Submit Word review
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={busy || !exportMd.trim()} onClick={() => void runExport("pdf")}>
                <Download className="h-4 w-4" /> Submit PDF review
              </Button>
              <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void verifySample()}>
                <ShieldCheck className="h-4 w-4" /> Verify cites
              </Button>
            </div>
          </div>
        )}

        {tab === "reviews" && (
          <ul className="space-y-2">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-xl border border-border px-3 py-2 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{r.title || r.kind}</p>
                    <p className="text-xs text-muted">
                      {r.status} · integrity {r.integrity_score ?? "n/a"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {r.status === "pending" && (
                      <>
                        <Button
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void (async () => {
                              setBusy(true);
                              try {
                                const score = Number(r.integrity_score ?? 0);
                                await api.approveReview(r.id, {
                                  override_integrity: score < 0.7,
                                  note: score < 0.7 ? "Manual override after review" : undefined,
                                });
                                setReviews(await api.listReviews());
                              } catch (err) {
                                setError(err instanceof Error ? err.message : "Approve failed");
                              } finally {
                                setBusy(false);
                              }
                            })()
                          }
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() =>
                            void (async () => {
                              await api.rejectReview(r.id, "Rejected in UI");
                              setReviews(await api.listReviews());
                            })()
                          }
                        >
                          Reject
                        </Button>
                      </>
                    )}
                    {r.status === "approved" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          void (async () => {
                            const { blob, filename } = await api.downloadReview(r.id);
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = filename;
                            a.click();
                            URL.revokeObjectURL(url);
                          })()
                        }
                      >
                        Download
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            ))}
            {!reviews.length && <li className="text-sm text-muted">No outbound reviews yet.</li>}
          </ul>
        )}

        {tab === "audit" && (
          <ul className="max-h-64 space-y-2 overflow-y-auto text-xs">
            {audit.map((a, i) => (
              <li key={i} className="rounded-lg border border-border/70 px-3 py-2">
                <span className="font-semibold">{a.action}</span>
                <span className="text-muted"> · {new Date(a.created_at).toLocaleString()}</span>
              </li>
            ))}
            {audit.length === 0 && <li className="text-muted">No audit events yet.</li>}
          </ul>
        )}

        {error && <p className="text-sm text-danger">{error}</p>}
        {out && (
          <pre className="max-h-64 overflow-auto rounded-xl bg-surface-2/50 p-3 text-xs text-muted whitespace-pre-wrap">{out}</pre>
        )}
      </div>
    </div>
  );
}
