"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronRight,
  Download,
  FileText,
  Gavel,
  ImageIcon,
  Loader2,
  Mic,
  MoreHorizontal,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { CaseDetail, CaseDocument, DraftTemplate, PlaybookSummary } from "@ata/shared-types";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Markdown } from "@/components/chat/markdown";
import { cn } from "@/lib/utils";

const ACCEPT =
  ".pdf,image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.tif,.tiff,.heic,.heif,.docx,.pptx,.xlsx,.csv,.eml,.txt";

function isImage(ct: string) {
  return ct.startsWith("image/");
}

function BarChart({
  items,
  label,
}: {
  items: Array<{ label: string; value: number; tone?: string }>;
  label: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">{label}</p>
      <div className="mt-3 space-y-2">
        {items.length === 0 && <p className="text-xs text-muted">No data yet</p>}
        {items.map((item) => (
          <div key={item.label} className="grid grid-cols-[72px_1fr_24px] items-center gap-2 text-xs">
            <span className="truncate text-muted">{item.label}</span>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div
                className={cn("h-full rounded-full transition-all duration-500", item.tone || "bg-accent")}
                style={{ width: `${(item.value / max) * 100}%` }}
              />
            </div>
            <span className="text-right tabular-nums text-muted">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

type LiveKind = "idle" | "research" | "precedents" | "treatment" | "ask" | "draft" | "diligence" | "playbook";

export function CaseCommandCenter({
  caseData,
  onRefresh,
  onTalk,
  talking,
  onDeleteCase,
  onUpload,
  uploading,
  onRemoveDoc,
  canEdit,
}: {
  caseData: CaseDetail;
  onRefresh: () => void;
  onTalk: () => void;
  talking: boolean;
  onDeleteCase: () => void;
  onUpload: (files: FileList | null, docKind?: string) => void;
  uploading: boolean;
  onRemoveDoc: (doc: CaseDocument) => void;
  canEdit: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [docKind, setDocKind] = useState("evidence");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [liveKind, setLiveKind] = useState<LiveKind>("idle");
  const [live, setLive] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playbooks, setPlaybooks] = useState<PlaybookSummary[]>([]);
  const [templates, setTemplates] = useState<DraftTemplate[]>([]);
  const [templateId, setTemplateId] = useState("sp_complaint");
  const [partyName, setPartyName] = useState("");
  const [issueTitle, setIssueTitle] = useState("");
  const [strategy, setStrategy] = useState(caseData.strategy || "");
  const [chats, setChats] = useState<Array<{ id: string; title: string; updated_at: string }>>([]);
  const [reviews, setReviews] = useState<
    Array<{ id: string; status: string; title?: string | null; integrity_score?: number | null }>
  >([]);
  const [showSources, setShowSources] = useState(true);
  const [mode, setMode] = useState<"assist" | "draft">("assist");

  useEffect(() => {
    setStrategy(caseData.strategy || "");
  }, [caseData.strategy]);

  useEffect(() => {
    void api.listPlaybooks().then(setPlaybooks).catch(() => setPlaybooks([]));
    void api.listDraftTemplates().then((t) => {
      setTemplates(t);
      if (t[0]) setTemplateId(t[0].id);
    });
    void api.caseConversations(caseData.id).then(setChats).catch(() => setChats([]));
    void api.listReviews().then(setReviews).catch(() => setReviews([]));
  }, [caseData.id]);

  const rollup = caseData.rollup;
  const parties = caseData.parties || [];
  const issues = caseData.issues || [];
  const exhibits = caseData.exhibits || [];
  const timeline = caseData.timeline || [];

  const docKindBars = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of caseData.documents) {
      const k = d.doc_kind || "other";
      map.set(k, (map.get(k) || 0) + 1);
    }
    return [...map.entries()].map(([label, value]) => ({ label, value, tone: "bg-accent" }));
  }, [caseData.documents]);

  const confidenceBars = useMemo(() => {
    const map = { high: 0, medium: 0, low: 0 };
    for (const p of rollup.provisions || []) {
      const c = (p.confidence || "medium").toLowerCase() as keyof typeof map;
      if (c in map) map[c] += 1;
      else map.medium += 1;
    }
    for (const a of rollup.articles || []) {
      const c = (a.confidence || "medium").toLowerCase() as keyof typeof map;
      if (c in map) map[c] += 1;
      else map.medium += 1;
    }
    return [
      { label: "high", value: map.high, tone: "bg-success" },
      { label: "medium", value: map.medium, tone: "bg-accent" },
      { label: "low", value: map.low, tone: "bg-danger" },
    ];
  }, [rollup]);

  const issueBars = useMemo(() => {
    const map = new Map<string, number>();
    for (const i of issues) map.set(i.status || "open", (map.get(i.status || "open") || 0) + 1);
    return [...map.entries()].map(([label, value]) => ({ label, value }));
  }, [issues]);

  const pendingReviews = reviews.filter((r) => r.status === "pending").length;

  async function runLive(kind: LiveKind, fn: () => Promise<Record<string, unknown>>) {
    setBusy(true);
    setError(null);
    setLiveKind(kind);
    try {
      setLive(await fn());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function onCommand(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    const q = query.trim();
    if (mode === "draft") {
      await runLive("draft", () =>
        api.draftDocument({
          template_id: templateId,
          facts: `${caseData.title}\n${caseData.summary || ""}\n${q}`,
          case_id: caseData.id,
          jurisdiction: caseData.jurisdiction || undefined,
        }),
      );
      return;
    }
    const facts =
      caseData.summary ||
      caseData.documents
        .map((d) => d.analysis?.summary)
        .filter(Boolean)
        .slice(0, 3)
        .join("\n") ||
      q;
    await runLive("research", async () => {
      const [research, precedents, ask] = await Promise.all([
        api.deepResearch(q, caseData.jurisdiction || "India"),
        api.findPrecedents(String(facts).slice(0, 4000), q, caseData.jurisdiction || undefined),
        api.askMatter(caseData.id, q),
      ]);
      return { research, precedents, matter_answer: ask };
    });
  }

  const liveMarkdown = useMemo(() => {
    if (!live) return "";
    if (liveKind === "draft" && typeof live.body_markdown === "string") return live.body_markdown;
    if (liveKind === "ask" && typeof live.answer === "string") return live.answer;
    if (liveKind === "treatment") {
      const status = String(live.status || live.treatment || "checked");
      const notes = typeof live.notes === "string" ? live.notes : typeof live.summary === "string" ? live.summary : "";
      const cite = String(live.citation || live.ref || "");
      return [`## Treatment · ${status}`, cite ? `**Citation:** ${cite}` : "", notes, "```json\n" + JSON.stringify(live, null, 2).slice(0, 6000) + "\n```"]
        .filter(Boolean)
        .join("\n\n");
    }
    if (live.matter_answer && typeof (live.matter_answer as { answer?: string }).answer === "string") {
      const ma = live.matter_answer as { answer?: string; confidence?: string };
      const research = live.research as { memo?: string; executive_summary?: string } | undefined;
      const prec = live.precedents as { authorities?: Array<{ name?: string; holding?: string }> } | undefined;
      return [
        `## Matter answer`,
        ma.answer || "",
        research?.executive_summary ? `\n## Research summary\n${research.executive_summary}` : "",
        research?.memo ? `\n### Research memo\n${research.memo}` : "",
        prec?.authorities?.length
          ? `\n## Precedents\n${prec.authorities
              .slice(0, 6)
              .map((a) => `- **${a.name || "Authority"}** — ${a.holding || ""}`)
              .join("\n")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");
    }
    if (typeof live.memo === "string") return live.memo;
    if (typeof live.executive_summary === "string") return String(live.executive_summary);
    if (typeof live.answer === "string") return String(live.answer);
    return "```json\n" + JSON.stringify(live, null, 2).slice(0, 12000) + "\n```";
  }, [live, liveKind]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-background">
      {/* Breadcrumb + header — Harvey vault style */}
      <header className="shrink-0 border-b border-border bg-surface px-5 py-4 md:px-8">
        <div className="flex flex-wrap items-center gap-1 text-xs text-muted">
          <Link href="/cases" className="hover:text-foreground">
            Cases
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">{caseData.title}</span>
        </div>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] md:text-[28px]">{caseData.title}</h1>
            </div>
            <p className="mt-1 text-xs text-muted">
              {caseData.document_count} documents · {issues.length} issues · {exhibits.length} exhibits
              {caseData.jurisdiction ? ` · ${caseData.jurisdiction}` : ""} · {caseData.my_role || "owner"} · Answered{" "}
              {new Date(caseData.updated_at || caseData.created_at).toLocaleString([], {
                hour: "numeric",
                minute: "2-digit",
                month: "short",
                day: "numeric",
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={onTalk} disabled={talking}>
              {talking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mic className="h-3.5 w-3.5" />}
              Talk
            </Button>
            <Button variant="outline" size="sm" onClick={onRefresh}>
              Save as workflow
            </Button>
            <Button size="sm" onClick={() => void navigator.clipboard?.writeText(liveMarkdown || caseData.summary || "")}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
            <Button variant="ghost" size="icon" onClick={onDeleteCase} className="text-danger">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <button type="button" className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted hover:bg-surface-2 hover:text-foreground">
            Filter
          </button>
          <button
            type="button"
            disabled={!canEdit || uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted hover:bg-surface-2 hover:text-foreground disabled:opacity-40"
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Add file
          </button>
          <select
            value={docKind}
            onChange={(e) => setDocKind(e.target.value)}
            className="h-8 rounded-lg border border-border bg-surface px-2 text-xs"
          >
            {["evidence", "report", "contract", "order", "fir", "medical", "email", "other"].map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPT}
            multiple
            className="hidden"
            onChange={(e) => onUpload(e.target.files, docKind)}
          />
          <div className="ml-auto flex items-center gap-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-success" /> Show verification
            </span>
            <MoreHorizontal className="h-4 w-4" />
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Main column */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
          {/* KPI + charts strip */}
          <section className="grid gap-3 border-b border-border bg-surface px-5 py-4 md:grid-cols-12 md:px-8">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:col-span-5">
              {[
                { k: "Evidence", v: caseData.documents.length },
                { k: "Provisions", v: rollup.provisions?.length || 0 },
                { k: "Articles", v: rollup.articles?.length || 0 },
                { k: "Reviews", v: pendingReviews },
              ].map((m) => (
                <div key={m.k} className="rounded-lg border border-border px-3 py-2.5">
                  <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted">{m.k}</p>
                  <p className="mt-0.5 text-xl font-semibold tabular-nums tracking-tight">{m.v}</p>
                </div>
              ))}
            </div>
            <div className="grid gap-4 rounded-lg border border-border p-3 sm:grid-cols-3 md:col-span-7">
              <BarChart label="Document kinds" items={docKindBars} />
              <BarChart label="Cite confidence" items={confidenceBars} />
              <BarChart label="Issue status" items={issueBars.length ? issueBars : [{ label: "open", value: 0 }]} />
            </div>
          </section>

          {/* Vault data grid */}
          <section className="border-b border-border px-5 py-4 md:px-8">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">Vault</p>
              <p className="text-xs text-muted">{timeline.length} timeline events</p>
            </div>
            <div className="mt-3 overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-border bg-surface-2/60 text-[11px] uppercase tracking-[0.08em] text-muted">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">#</th>
                    <th className="px-3 py-2.5 font-medium">Name</th>
                    <th className="px-3 py-2.5 font-medium">Kind</th>
                    <th className="px-3 py-2.5 font-medium">Summary</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {caseData.documents.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-3 py-10 text-center text-muted">
                        Add files to populate the vault grid and feed research.
                      </td>
                    </tr>
                  )}
                  {caseData.documents.map((doc, i) => {
                    const ok = Boolean(doc.analysis?.summary);
                    return (
                      <tr
                        key={doc.id}
                        className={cn(
                          "border-b border-border/70 last:border-0",
                          ok ? "bg-success/[0.04]" : "bg-danger/[0.03]",
                        )}
                      >
                        <td className="px-3 py-2.5 tabular-nums text-muted">{i + 1}</td>
                        <td className="px-3 py-2.5">
                          <span className="inline-flex items-center gap-2 font-medium">
                            {isImage(doc.content_type) ? (
                              <ImageIcon className="h-3.5 w-3.5 text-rose" />
                            ) : (
                              <FileText className="h-3.5 w-3.5 text-accent" />
                            )}
                            <span className="max-w-[200px] truncate">{doc.filename}</span>
                          </span>
                        </td>
                        <td className="px-3 py-2.5 uppercase tracking-wide text-muted">{doc.doc_kind}</td>
                        <td className="max-w-[280px] truncate px-3 py-2.5 text-muted">
                          {doc.analysis?.summary ? String(doc.analysis.summary) : "Analyzing…"}
                        </td>
                        <td className="px-3 py-2.5">
                          {ok ? (
                            <span className="text-success">Verified</span>
                          ) : (
                            <span className="text-danger">Pending</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button type="button" onClick={() => onRemoveDoc(doc)} className="text-muted hover:text-danger">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Assist / Draft command + live document */}
          <section className="grid min-h-0 flex-1 gap-0 xl:grid-cols-12">
            <div className="border-b border-border px-5 py-5 md:px-8 xl:col-span-5 xl:border-b-0 xl:border-r">
              <div className="rounded-xl border border-border bg-surface p-4 shadow-soft">
                <div className="flex gap-5 border-b border-border pb-2">
                  {(
                    [
                      ["assist", "Assist"],
                      ["draft", "Draft"],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setMode(k)}
                      className={cn(
                        "pb-2 text-sm font-medium",
                        mode === k ? "border-b-2 border-foreground text-foreground" : "text-muted",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <form onSubmit={(e) => void onCommand(e)} className="mt-4">
                  <p className="text-sm font-semibold">Query</p>
                  <Textarea
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    rows={4}
                    className="mt-2"
                    placeholder="e.g. Map BNSS remedies after FIR refusal and draft next steps for this file."
                  />
                  {mode === "draft" && (
                    <Select value={templateId} onChange={(e) => setTemplateId(e.target.value)} className="mt-2 h-9 text-xs">
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </Select>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button type="submit" disabled={busy || !query.trim()} className="w-full rounded-full sm:w-auto">
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                      {mode === "draft" ? "Draft with A.T.A." : "Ask A.T.A."}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void runLive("diligence", () =>
                          api.diligenceAsk(caseData.id, query.trim() || "Summarize risks and missing evidence."),
                        )
                      }
                    >
                      Diligence
                    </Button>
                  </div>
                  {error && <p className="mt-2 text-xs text-danger">{error}</p>}
                </form>

                {/* Matter structure compact */}
                <div className="mt-6 space-y-4 border-t border-border pt-4 text-xs">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">Parties</p>
                    <ul className="mt-1.5 space-y-1">
                      {parties.map((p) => (
                        <li key={p.id}>
                          <span className="font-medium">{p.name}</span>
                          <span className="text-muted"> · {p.role}</span>
                        </li>
                      ))}
                      {!parties.length && <li className="text-muted">None yet</li>}
                    </ul>
                    {canEdit && (
                      <div className="mt-2 flex gap-1">
                        <Input value={partyName} onChange={(e) => setPartyName(e.target.value)} placeholder="Add party" className="h-8 text-xs" />
                        <Button
                          size="sm"
                          disabled={!partyName.trim()}
                          onClick={() =>
                            void (async () => {
                              await api.createParty(caseData.id, { name: partyName.trim(), role: "client" });
                              setPartyName("");
                              onRefresh();
                            })()
                          }
                        >
                          +
                        </Button>
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">Issues</p>
                    <ul className="mt-1.5 space-y-1">
                      {issues.map((i) => (
                        <li key={i.id} className="flex items-center justify-between gap-2">
                          <span className="font-medium">{i.title}</span>
                          {canEdit && (
                            <button
                              type="button"
                              className="text-accent hover:underline"
                              onClick={() =>
                                void runLive("playbook", async () => {
                                  const brief = (await api.briefIssue(caseData.id, i.id)) as Record<string, unknown>;
                                  onRefresh();
                                  return brief;
                                })
                              }
                            >
                              Brief
                            </button>
                          )}
                        </li>
                      ))}
                      {!issues.length && <li className="text-muted">None yet</li>}
                    </ul>
                    {canEdit && (
                      <div className="mt-2 flex gap-1">
                        <Input value={issueTitle} onChange={(e) => setIssueTitle(e.target.value)} placeholder="New issue" className="h-8 text-xs" />
                        <Button
                          size="sm"
                          disabled={!issueTitle.trim()}
                          onClick={() =>
                            void (async () => {
                              await api.createIssue(caseData.id, { title: issueTitle.trim() });
                              setIssueTitle("");
                              onRefresh();
                            })()
                          }
                        >
                          +
                        </Button>
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">Playbooks</p>
                    <ul className="mt-1.5 space-y-1">
                      {playbooks.map((pb) => (
                        <li key={pb.id}>
                          <button
                            type="button"
                            disabled={busy || !canEdit}
                            onClick={() =>
                              void runLive("playbook", async () => {
                                const res = await api.runPlaybook(pb.id, caseData.id);
                                onRefresh();
                                return res;
                              })
                            }
                            className="w-full rounded-lg border border-border px-2.5 py-2 text-left hover:bg-surface-2 disabled:opacity-40"
                          >
                            <span className="font-medium">{pb.title}</span>
                            <span className="mt-0.5 block text-muted">{pb.summary}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">Strategy</p>
                    <Textarea value={strategy} onChange={(e) => setStrategy(e.target.value)} rows={3} disabled={!canEdit} className="mt-1.5 text-xs" />
                    {canEdit && (
                      <Button
                        size="sm"
                        className="mt-2"
                        onClick={() =>
                          void (async () => {
                            await api.updateCaseStrategy(caseData.id, { strategy });
                            onRefresh();
                          })()
                        }
                      >
                        Save
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Live analysis as document */}
            <div className="flex min-h-[420px] flex-col xl:col-span-7">
              <div className="flex items-center justify-between border-b border-border px-5 py-3 md:px-6">
                <div className="flex items-center gap-2">
                  <Gavel className="h-4 w-4 text-muted" />
                  <p className="text-sm font-semibold">
                    Live analysis{liveKind !== "idle" ? ` · ${liveKind}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSources((v) => !v)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-muted hover:text-foreground xl:hidden"
                  >
                    Sources
                  </button>
                  <span className="rounded-md border border-border px-2 py-1 text-[11px] text-muted">Version 1</span>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 md:px-8">
                {busy && !liveMarkdown && (
                  <p className="flex items-center gap-2 text-sm text-muted">
                    <Loader2 className="h-4 w-4 animate-spin" /> Working the matter…
                  </p>
                )}
                {!busy && !liveMarkdown && (
                  <div className="text-sm text-muted">
                    <p className="font-medium text-foreground">Matter workspace</p>
                    <p className="mt-1 max-w-md">
                      Ask once — research, precedents, and matter-grounded answers stream into this document. No separate lab tabs.
                    </p>
                    {caseData.summary && (
                      <div className="ata-prose mt-6 rounded-lg border border-border bg-surface p-4">
                        <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">Case summary</p>
                        <p className="mt-2">{caseData.summary}</p>
                      </div>
                    )}
                  </div>
                )}
                {liveMarkdown && (
                  <article className="ata-prose mx-auto max-w-3xl">
                    <Markdown text={liveMarkdown} />
                  </article>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Right sources / authorities — Harvey Sources rail */}
        {showSources && (
          <aside className="hidden w-[280px] shrink-0 flex-col border-l border-border bg-surface xl:flex">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <p className="text-sm font-semibold">Sources</p>
              <button type="button" onClick={() => setShowSources(false)} className="rounded-md p-1 text-muted hover:bg-surface-2">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="border-b border-border px-3 py-2">
              <div className="flex h-9 items-center gap-2 rounded-lg border border-border bg-surface-2/50 px-2.5 text-xs text-muted">
                <Search className="h-3.5 w-3.5" />
                Search authorities
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <p className="px-1 text-[11px] font-medium uppercase tracking-[0.1em] text-muted">Authority map</p>
              <ul className="mt-2 space-y-2">
                {(rollup.provisions || []).slice(0, 14).map((p) => (
                  <li key={p.ref}>
                    <div className="rounded-xl border border-border px-3 py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-accent">{p.ref}</span>
                        <button
                          type="button"
                          disabled={busy}
                          className="text-[10px] uppercase tracking-wide text-muted hover:text-accent"
                          onClick={() => void runLive("treatment", () => api.treatmentCheck(p.ref, p.why || caseData.title))}
                        >
                          Treat
                        </button>
                      </div>
                      {p.why && <p className="mt-1 text-[11px] text-muted">{p.why}</p>}
                    </div>
                  </li>
                ))}
                {(rollup.articles || []).slice(0, 8).map((a) => (
                  <li key={a.ref} className="rounded-xl border border-border px-3 py-2.5">
                    <span className="text-xs font-semibold">{a.ref}</span>
                    {a.why && <p className="mt-1 text-[11px] text-muted">{a.why}</p>}
                  </li>
                ))}
                {!rollup.provisions?.length && !rollup.articles?.length && (
                  <li className="px-1 py-6 text-center text-xs text-muted">Upload evidence to populate authorities.</li>
                )}
              </ul>

              {(rollup.next_steps || []).length > 0 && (
                <div className="mt-4 px-1">
                  <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">Next steps</p>
                  <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs">
                    {rollup.next_steps.slice(0, 6).map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                </div>
              )}

              <div className="mt-6 px-1">
                <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">Matter chats</p>
                <ul className="mt-2 space-y-1 text-xs">
                  {chats.map((c) => (
                    <li key={c.id}>
                      <Link href={`/talk?c=${c.id}&case=${caseData.id}`} className="font-medium hover:text-accent">
                        {c.title}
                      </Link>
                    </li>
                  ))}
                  {!chats.length && <li className="text-muted">No Talk threads yet</li>}
                </ul>
              </div>

              <div className="mt-6 px-1">
                <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">Exhibits</p>
                <ul className="mt-2 space-y-1 text-xs">
                  {exhibits.slice(0, 8).map((x) => (
                    <li key={x.id}>
                      <span className="font-mono text-accent">{x.exhibit_no}</span> {x.label}
                    </li>
                  ))}
                  {!exhibits.length && <li className="text-muted">None yet</li>}
                </ul>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
