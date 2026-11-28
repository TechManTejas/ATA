"use client";

import { FormEvent, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import type { CaseDetail } from "@ata/shared-types";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Markdown } from "@/components/chat/markdown";

export function CaseIntelligence({ caseData, onRefresh }: { caseData: CaseDetail; onRefresh: () => void }) {
  const [tool, setTool] = useState<"diligence" | "contract" | "chronology" | "compare" | "draft" | "folder">("diligence");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, unknown> | null>(null);
  const [question, setQuestion] = useState("");
  const [docA, setDocA] = useState(caseData.documents[0]?.id || "");
  const [docB, setDocB] = useState(caseData.documents[1]?.id || caseData.documents[0]?.id || "");
  const [folderName, setFolderName] = useState("");
  const [templateId, setTemplateId] = useState("research_memo");
  const [draftFacts, setDraftFacts] = useState(`Matter: ${caseData.title}`);

  const docs = useMemo(() => caseData.documents, [caseData.documents]);

  async function run(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setOut(null);
    try {
      if (tool === "diligence") {
        setOut(await api.diligenceAsk(caseData.id, question));
      } else if (tool === "contract") {
        if (!docA) throw new Error("Select a document");
        setOut(await api.contractReview({ document_id: docA, case_id: caseData.id }));
      } else if (tool === "chronology") {
        setOut(await api.extractChronology({ case_id: caseData.id }));
      } else if (tool === "compare") {
        if (!docA || !docB) throw new Error("Select two documents");
        setOut(await api.compareDocuments(docA, docB, caseData.id));
      } else if (tool === "draft") {
        setOut(
          await api.draftDocument({
            template_id: templateId,
            facts: draftFacts,
            case_id: caseData.id,
            jurisdiction: caseData.jurisdiction || undefined,
          }),
        );
      } else if (tool === "folder") {
        if (!folderName.trim()) throw new Error("Folder name required");
        await api.createCaseFolder(caseData.id, folderName.trim());
        setFolderName("");
        onRefresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tool failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 rounded-2xl border border-border bg-surface p-5 shadow-soft md:p-6">
      <h2 className="font-display text-lg font-semibold">Case intelligence</h2>
      <p className="mt-0.5 text-sm text-muted">
        Diligence Q&A, contract review, chronology, clause compare, drafting — over this matter’s vault.
      </p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {(
          [
            ["diligence", "Diligence Q&A"],
            ["contract", "Contract review"],
            ["chronology", "Chronology"],
            ["compare", "Compare docs"],
            ["draft", "Draft"],
            ["folder", "New folder"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTool(id);
              setOut(null);
              setError(null);
            }}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
              tool === id ? "bg-accent/10 text-accent" : "text-muted hover:bg-surface-2"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={run} className="mt-4 space-y-3">
        {tool === "diligence" && (
          <Field label="Question across the case file">
            <Textarea value={question} onChange={(e) => setQuestion(e.target.value)} rows={3} required />
          </Field>
        )}
        {(tool === "contract" || tool === "compare") && (
          <Field label={tool === "compare" ? "Document A" : "Document"}>
            <Select value={docA} onChange={(e) => setDocA(e.target.value)} required>
              {docs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.filename} (v{d.version || 1})
                </option>
              ))}
            </Select>
          </Field>
        )}
        {tool === "compare" && (
          <Field label="Document B">
            <Select value={docB} onChange={(e) => setDocB(e.target.value)} required>
              {docs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.filename} (v{d.version || 1})
                </option>
              ))}
            </Select>
          </Field>
        )}
        {tool === "draft" && (
          <>
            <Field label="Template">
              <Select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                <option value="research_memo">Research memo</option>
                <option value="legal_notice">Legal notice</option>
                <option value="sp_complaint">SP complaint</option>
                <option value="magistrate_175_3">Magistrate 175(3)</option>
                <option value="wage_demand">Wage demand</option>
                <option value="bail_application">Bail application</option>
                <option value="client_email">Client email</option>
              </Select>
            </Field>
            <Field label="Facts / instructions">
              <Textarea value={draftFacts} onChange={(e) => setDraftFacts(e.target.value)} rows={4} required />
            </Field>
          </>
        )}
        {tool === "folder" && (
          <Field label="Folder name">
            <input
              className="h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="Evidence / Pleadings / Correspondence"
              required
            />
          </Field>
        )}
        <Button type="submit" size="sm" disabled={busy || (tool !== "chronology" && tool !== "folder" && docs.length === 0 && tool !== "draft")}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Run"}
        </Button>
      </form>

      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      {out && (
        <div className="mt-4 max-h-[420px] overflow-y-auto rounded-xl border border-border/70 bg-surface-2/40 p-4 text-sm">
          {out.body_markdown ? (
            <div className="ata-prose">
              <Markdown text={String(out.body_markdown)} />
            </div>
          ) : out.answer ? (
            <>
              <p className="font-semibold">Answer</p>
              <p className="mt-1 text-muted">{String(out.answer)}</p>
            </>
          ) : out.summary ? (
            <p>{String(out.summary)}</p>
          ) : (
            <pre className="whitespace-pre-wrap text-xs text-muted">{JSON.stringify(out, null, 2)}</pre>
          )}
          {Array.isArray(out.risks) && (
            <ul className="mt-3 space-y-2">
              {(out.risks as { severity?: string; issue?: string; suggested_redline?: string }[]).map((r, i) => (
                <li key={i} className="rounded-lg border border-border/60 px-3 py-2">
                  <span className="font-semibold capitalize text-accent">{r.severity || "risk"}</span>
                  {r.issue && <span className="text-muted"> — {r.issue}</span>}
                  {r.suggested_redline && <p className="mt-1 text-xs">Redline: {r.suggested_redline}</p>}
                </li>
              ))}
            </ul>
          )}
          {Array.isArray(out.events) && (
            <ol className="mt-3 list-decimal space-y-1 pl-5">
              {(out.events as { date?: string; event?: string }[]).map((ev, i) => (
                <li key={i}>
                  <span className="font-medium">{ev.date || "?"} — </span>
                  {ev.event}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
