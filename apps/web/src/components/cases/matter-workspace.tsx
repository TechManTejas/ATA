"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type { CaseDetail, CaseDocument, CaseExhibit, CaseIssue, CaseParty, CaseTimelineEvent } from "@ata/shared-types";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Markdown } from "@/components/chat/markdown";
import { cn } from "@/lib/utils";

type Tab = "overview" | "parties" | "issues" | "timeline" | "exhibits" | "shares" | "ask";

const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "parties", label: "Parties" },
  { id: "issues", label: "Issues" },
  { id: "timeline", label: "Timeline" },
  { id: "exhibits", label: "Exhibits" },
  { id: "shares", label: "Shares" },
  { id: "ask", label: "Ask matter" },
];

export function MatterWorkspace({
  caseData,
  onRefresh,
}: {
  caseData: CaseDetail;
  onRefresh: () => void;
}) {
  const [tab, setTab] = useState<Tab>("overview");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [strategy, setStrategy] = useState(caseData.strategy || "");
  const [partyName, setPartyName] = useState("");
  const [partyRole, setPartyRole] = useState("client");
  const [issueTitle, setIssueTitle] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [shareEmail, setShareEmail] = useState("");
  const [shareRole, setShareRole] = useState("viewer");
  const [shares, setShares] = useState<Array<{ id: string; email?: string | null; role: string }>>([]);
  const [askQ, setAskQ] = useState("");
  const [askResult, setAskResult] = useState<Record<string, unknown> | null>(null);

  const parties = (caseData.parties || []) as CaseParty[];
  const issues = (caseData.issues || []) as CaseIssue[];
  const exhibits = (caseData.exhibits || []) as CaseExhibit[];
  const timeline = (caseData.timeline || []) as CaseTimelineEvent[];
  const docs = caseData.documents || [];
  const role = caseData.my_role || "owner";
  const canEdit = role === "owner" || role === "editor";
  const canShare = role === "owner";

  useEffect(() => {
    setStrategy(caseData.strategy || "");
  }, [caseData.strategy]);

  useEffect(() => {
    if (tab !== "shares") return;
    void api
      .listShares(caseData.id)
      .then((rows) => setShares(rows as Array<{ id: string; email?: string | null; role: string }>))
      .catch(() => setShares([]));
  }, [tab, caseData.id]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onRefresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-4 md:p-5">
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
              tab === t.id ? "bg-accent text-accent-foreground" : "text-muted hover:bg-surface-2 hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      {error && <p className="mt-3 text-xs text-danger">{error}</p>}

      {tab === "overview" && (
        <div className="mt-4 space-y-3">
          <p className="text-xs text-muted">
            Data region: <span className="font-semibold text-foreground">{caseData.data_region || "IN"}</span>
            {" · "}
            Role: <span className="font-semibold text-foreground">{role}</span>
            {caseData.folder_scope ? ` · folder scope ${caseData.folder_scope}` : ""}
          </p>
          <label className="block text-xs font-semibold text-muted">Strategy</label>
          <Textarea
            value={strategy}
            onChange={(e) => setStrategy(e.target.value)}
            rows={4}
            disabled={!canEdit}
          />
          <Button
            size="sm"
            disabled={busy || !canEdit}
            onClick={() =>
              void run(async () => {
                await api.updateCaseStrategy(caseData.id, { strategy });
              })
            }
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Save strategy
          </Button>
        </div>
      )}

      {tab === "parties" && (
        <div className="mt-4 space-y-3">
          <ul className="space-y-2 text-sm">
            {parties.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2">
                <span>
                  <span className="font-semibold">{p.name}</span>
                  <span className="ml-2 text-xs text-muted">{p.role}</span>
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api.deleteParty(caseData.id, p.id);
                    })
                  }
                >
                  Remove
                </Button>
              </li>
            ))}
            {!parties.length && <p className="text-sm text-muted">No parties yet.</p>}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Input value={partyName} onChange={(e) => setPartyName(e.target.value)} placeholder="Name" className="max-w-xs" />
            <Select value={partyRole} onChange={(e) => setPartyRole(e.target.value)} className="max-w-[140px]">
              {["client", "opponent", "witness", "counsel", "other"].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
            <Button
              size="sm"
              disabled={busy || !canEdit || !partyName.trim()}
              onClick={() =>
                void run(async () => {
                  await api.createParty(caseData.id, { name: partyName.trim(), role: partyRole });
                  setPartyName("");
                })
              }
            >
              Add party
            </Button>
          </div>
        </div>
      )}

      {tab === "issues" && (
        <div className="mt-4 space-y-3">
          {issues.map((issue) => (
            <div key={issue.id} className="rounded-xl border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">{issue.title}</p>
                  <p className="text-xs text-muted">
                    {issue.status} · {issue.priority}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await api.briefIssue(caseData.id, issue.id);
                      })
                    }
                  >
                    Build brief
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await api.deleteIssue(caseData.id, issue.id);
                      })
                    }
                  >
                    Remove
                  </Button>
                </div>
              </div>
              {!!issue.authorities?.length && (
                <ul className="mt-2 space-y-1 text-xs text-muted">
                  {issue.authorities.map((a, i) => (
                    <li key={i}>
                      <span className="font-medium text-foreground">{a.ref}</span>
                      {a.why ? ` — ${a.why}` : ""}
                    </li>
                  ))}
                </ul>
              )}
              {issue.outline && (
                <div className="mt-2 text-sm">
                  <Markdown text={issue.outline} />
                </div>
              )}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Input
              value={issueTitle}
              onChange={(e) => setIssueTitle(e.target.value)}
              placeholder="New issue"
              className="max-w-md"
            />
            <Button
              size="sm"
              disabled={busy || !issueTitle.trim()}
              onClick={() =>
                void run(async () => {
                  await api.createIssue(caseData.id, { title: issueTitle.trim() });
                  setIssueTitle("");
                })
              }
            >
              Add issue
            </Button>
          </div>
        </div>
      )}

      {tab === "timeline" && (
        <div className="mt-4 space-y-3">
          <ul className="space-y-2">
            {timeline.map((e) => (
              <li key={e.id} className="flex items-start justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm">
                <div>
                  <p className="font-semibold">
                    {e.event_date || "Undated"} — {e.title}
                  </p>
                  {e.description && <p className="text-xs text-muted">{e.description}</p>}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api.deleteTimelineEvent(caseData.id, e.id);
                    })
                  }
                >
                  Remove
                </Button>
              </li>
            ))}
            {!timeline.length && <p className="text-sm text-muted">No timeline events yet.</p>}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="max-w-[160px]" />
            <Input
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              placeholder="Event title"
              className="max-w-sm"
            />
            <Button
              size="sm"
              disabled={busy || !eventTitle.trim()}
              onClick={() =>
                void run(async () => {
                  await api.createTimelineEvent(caseData.id, {
                    title: eventTitle.trim(),
                    event_date: eventDate || undefined,
                  });
                  setEventTitle("");
                })
              }
            >
              Add event
            </Button>
          </div>
        </div>
      )}

      {tab === "exhibits" && (
        <div className="mt-4 space-y-3">
          <ul className="space-y-2">
            {exhibits.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm">
                <span>
                  <span className="font-mono text-xs text-accent">{x.exhibit_no}</span>{" "}
                  <span className="font-semibold">{x.label}</span>
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api.deleteExhibit(caseData.id, x.id);
                    })
                  }
                >
                  Remove
                </Button>
              </li>
            ))}
            {!exhibits.length && <p className="text-sm text-muted">Exhibit binder is empty.</p>}
          </ul>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted">Add document to binder</p>
            <div className="flex flex-wrap gap-2">
              {docs.map((d: CaseDocument) => (
                <Button
                  key={d.id}
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api.exhibitFromDocument(caseData.id, { document_id: d.id });
                    })
                  }
                >
                  + {d.filename}
                </Button>
              ))}
              {!docs.length && <p className="text-sm text-muted">Upload documents first.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === "shares" && (
        <div className="mt-4 space-y-3">
          <p className="text-xs text-muted">
            Vault ACL — share with another registered user. Optional folder scope limits docs to that folder subtree.
            {!canShare && " (owner only)"}
          </p>
          <ul className="space-y-2">
            {shares.map((s) => (
              <li key={s.id} className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-sm">
                <span>
                  {s.email || s.id} · <span className="text-muted">{s.role}</span>
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api.deleteShare(caseData.id, s.id);
                      setShares((prev) => prev.filter((x) => x.id !== s.id));
                    })
                  }
                >
                  Revoke
                </Button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Input
              value={shareEmail}
              onChange={(e) => setShareEmail(e.target.value)}
              placeholder="colleague@example.com"
              className="max-w-xs"
            />
            <Select value={shareRole} onChange={(e) => setShareRole(e.target.value)} className="max-w-[120px]">
              <option value="viewer">viewer</option>
              <option value="editor">editor</option>
            </Select>
            <Button
              size="sm"
              disabled={busy || !canShare || !shareEmail.trim()}
              onClick={() =>
                void run(async () => {
                  await api.createShare(caseData.id, { email: shareEmail.trim(), role: shareRole });
                  setShareEmail("");
                  const rows = await api.listShares(caseData.id);
                  setShares(rows as Array<{ id: string; email?: string | null; role: string }>);
                })
              }
            >
              Share
            </Button>
          </div>
        </div>
      )}

      {tab === "ask" && (
        <div className="mt-4 space-y-3">
          <Textarea
            value={askQ}
            onChange={(e) => setAskQ(e.target.value)}
            rows={3}
            placeholder="Ask across parties, exhibits, timeline, and all uploads…"
          />
          <Button
            size="sm"
            disabled={busy || !askQ.trim()}
            onClick={() =>
              void run(async () => {
                const res = await api.askMatter(caseData.id, askQ.trim());
                setAskResult(res);
              })
            }
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Ask whole matter
          </Button>
          {askResult && (
            <div className="rounded-xl border border-border bg-surface-2/40 p-3 text-sm">
              <p className="text-xs font-semibold text-muted">
                Confidence: {String(askResult.confidence || "n/a")}
                {askResult.integrity && typeof askResult.integrity === "object"
                  ? ` · integrity ${(askResult.integrity as { integrity_score?: number }).integrity_score ?? "n/a"}`
                  : ""}
              </p>
              <div className="mt-2">
                <Markdown text={String(askResult.answer || "")} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
