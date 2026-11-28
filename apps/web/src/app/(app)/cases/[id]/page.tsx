"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  FileText,
  ImageIcon,
  Loader2,
  Mic,
  Scale,
  Trash2,
  Upload,
} from "lucide-react";
import type { CaseDetail, CaseDocument } from "@ata/shared-types";
import { api } from "@/lib/api";
import { notifyConversationsChanged } from "@/lib/events";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Markdown } from "@/components/chat/markdown";
import { CaseIntelligence } from "@/components/cases/case-intelligence";
import { MatterWorkspace } from "@/components/cases/matter-workspace";
import { WorkspaceTools } from "@/components/workspace/workspace-tools";
import { cn } from "@/lib/utils";

const ACCEPT =
  ".pdf,image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.tif,.tiff,.heic,.heif,.docx,.pptx,.xlsx,.csv,.eml,.txt";

function isImage(ct: string) {
  return ct.startsWith("image/");
}

export default function CaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [caseData, setCaseData] = useState<CaseDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [talking, setTalking] = useState(false);
  const [docKind, setDocKind] = useState("evidence");

  const load = useCallback(async () => {
    try {
      const detail = await api.getCase(id);
      setCaseData(detail);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Case not found");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onUpload(files: FileList | null) {
    if (!files?.length || uploading) return;
    setUploading(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        await api.uploadCaseDocument(id, file, docKind, file.name);
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function removeDoc(doc: CaseDocument) {
    const ok = await confirm({
      title: "Remove this document?",
      description: `"${doc.filename}" will be deleted from this case.`,
      confirmLabel: "Remove",
      destructive: true,
    });
    if (!ok) return;
    await api.deleteCaseDocument(id, doc.id).catch(() => undefined);
    await load();
  }

  async function startTalk() {
    setTalking(true);
    try {
      const res = await api.talkAboutCase(id);
      notifyConversationsChanged();
      router.push(`/talk?c=${res.conversation_id}&case=${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start Talk");
      setTalking(false);
    }
  }

  async function removeCase() {
    const ok = await confirm({
      title: "Delete this case?",
      description: "All uploaded documents for this case will be removed.",
      confirmLabel: "Delete case",
      destructive: true,
    });
    if (!ok) return;
    await api.deleteCase(id);
    router.push("/cases");
  }

  if (!caseData && !error) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Opening case…
      </div>
    );
  }

  if (!caseData) {
    return (
      <div className="mx-auto max-w-lg px-5 py-16 text-center">
        <p className="text-danger">{error || "Case not found"}</p>
        <Link href="/cases" className="mt-4 inline-block text-sm text-accent">
          Back to cases
        </Link>
      </div>
    );
  }

  const rollup = caseData.rollup;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl px-5 py-6 md:px-8 md:py-8">
        <Link href="/cases" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Cases
        </Link>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="label-mono text-muted">{caseData.status} case</p>
            <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight md:text-4xl">{caseData.title}</h1>
            <p className="mt-2 text-sm text-muted">
              {caseData.jurisdiction || "Jurisdiction not set"} · {caseData.document_count} file
              {caseData.document_count === 1 ? "" : "s"}
              {caseData.data_region ? ` · data ${caseData.data_region}` : ""}
            </p>
            {caseData.summary && <p className="mt-3 max-w-2xl text-sm leading-relaxed text-foreground/80">{caseData.summary}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void startTalk()} disabled={talking}>
              {talking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4" />}
              Talk about this case
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void removeCase()} className="text-danger">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {error && <p className="mt-4 text-sm text-danger">{error}</p>}

        <section className="mt-8 rounded-2xl border border-border bg-surface p-5 shadow-soft md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold">Documents</h2>
              <p className="mt-0.5 text-sm text-muted">
                PDF, images, DOCX, PPTX, XLSX, CSV, EML — reports, evidence, contracts, emails.
              </p>
              {(caseData.folders?.length || 0) > 0 && (
                <p className="mt-1 text-xs text-muted">
                  Folders: {caseData.folders!.map((f) => f.name).join(" · ")}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={docKind}
                onChange={(e) => setDocKind(e.target.value)}
                className="h-9 rounded-xl border border-border bg-surface-2 px-3 text-xs font-medium"
              >
                <option value="evidence">Evidence</option>
                <option value="report">Report</option>
                <option value="contract">Contract</option>
                <option value="order">Order / notice</option>
                <option value="fir">FIR / complaint</option>
                <option value="medical">Medical</option>
                <option value="email">Email</option>
                <option value="other">Other</option>
              </select>
              <input
                ref={fileRef}
                type="file"
                accept={ACCEPT}
                multiple
                className="hidden"
                onChange={(e) => void onUpload(e.target.files)}
              />
              <Button size="sm" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                Upload
              </Button>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {caseData.documents.length === 0 && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex w-full flex-col items-center rounded-xl border border-dashed border-border px-4 py-10 text-center transition hover:border-accent/50"
              >
                <Upload className="h-6 w-6 text-muted" />
                <p className="mt-2 text-sm font-medium">Drop case files here</p>
                <p className="mt-1 text-xs text-muted">PDF · images · DOCX · PPTX · XLSX · EML · TXT</p>
              </button>
            )}
            {caseData.documents.map((doc) => (
              <DocumentCard key={doc.id} doc={doc} onRemove={() => void removeDoc(doc)} />
            ))}
          </div>
        </section>

        <div className="mt-8">
          <MatterWorkspace caseData={caseData} onRefresh={() => void load()} />
        </div>

        <CaseIntelligence caseData={caseData} onRefresh={() => void load()} />

        <div className="mt-6">
          <CaseWorkspace caseId={caseData.id} />
        </div>

        {(rollup.provisions.length > 0 || rollup.articles.length > 0 || rollup.next_steps.length > 0) && (
          <section className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
              <p className="flex items-center gap-2 label-mono text-muted">
                <Scale className="h-3.5 w-3.5" /> Sections & provisions
              </p>
              <ul className="mt-3 space-y-2.5">
                {rollup.provisions.map((p) => (
                  <li key={p.ref} className="text-sm">
                    <span className="font-semibold text-accent">{p.ref}</span>
                    {p.why && <span className="mt-0.5 block text-muted">{p.why}</span>}
                  </li>
                ))}
                {rollup.provisions.length === 0 && <li className="text-sm text-muted">Upload documents to extract sections.</li>}
              </ul>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
              <p className="label-mono text-muted">Constitutional articles</p>
              <ul className="mt-3 space-y-2.5">
                {rollup.articles.map((a) => (
                  <li key={a.ref} className="text-sm">
                    <span className="font-semibold">{a.ref}</span>
                    {a.why && <span className="mt-0.5 block text-muted">{a.why}</span>}
                  </li>
                ))}
                {rollup.articles.length === 0 && <li className="text-sm text-muted">No articles extracted yet.</li>}
              </ul>
              {rollup.next_steps.length > 0 && (
                <>
                  <p className="mt-5 label-mono text-muted">Next steps</p>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-sm">
                    {rollup.next_steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                </>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function CaseWorkspace({ caseId }: { caseId: string }) {
  const [chats, setChats] = useState<Array<{ id: string; title: string; updated_at: string }>>([]);
  useEffect(() => {
    void api.caseConversations(caseId).then(setChats).catch(() => setChats([]));
  }, [caseId]);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
        <h2 className="font-display text-lg font-semibold">Matter chats</h2>
        <p className="mt-0.5 text-sm text-muted">Persistent Talk threads linked to this case.</p>
        <ul className="mt-4 space-y-2">
          {chats.map((c) => (
            <li key={c.id}>
              <Link href={`/talk?c=${c.id}&case=${caseId}`} className="block rounded-xl border border-border px-3 py-2 text-sm hover:border-accent/40">
                <span className="font-semibold">{c.title}</span>
                <span className="mt-0.5 block text-xs text-muted">{new Date(c.updated_at).toLocaleString()}</span>
              </Link>
            </li>
          ))}
          {chats.length === 0 && <li className="text-sm text-muted">No linked chats yet — use Talk about this case.</li>}
        </ul>
      </div>
      <WorkspaceTools caseId={caseId} />
    </div>
  );
}

function DocumentCard({ doc, onRemove }: { doc: CaseDocument; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const analysis = doc.analysis || {};
  return (
    <div className="rounded-xl border border-border/80 bg-surface-2/40 p-4">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
            isImage(doc.content_type) ? "bg-rose/15 text-rose" : "bg-accent/10 text-accent",
          )}
        >
          {isImage(doc.content_type) ? <ImageIcon className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold">{doc.filename}</p>
            <span className="rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted">
              {doc.doc_kind}
            </span>
          </div>
          {analysis.summary && <p className="mt-1 text-sm leading-relaxed text-muted">{String(analysis.summary)}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => setOpen((v) => !v)} className="text-xs font-medium text-accent hover:underline">
              {open ? "Hide analysis" : "Show analysis"}
            </button>
            <button type="button" onClick={onRemove} className="text-xs font-medium text-danger hover:underline">
              Remove
            </button>
          </div>
        </div>
      </div>
      {open && (
        <div className="mt-4 border-t border-border/60 pt-3 text-sm">
          {(analysis.provisions as { ref: string; why?: string }[] | undefined)?.length ? (
            <div className="mb-3">
              <p className="label-mono text-muted">Provisions</p>
              <ul className="mt-1.5 space-y-1">
                {(analysis.provisions as { ref: string; why?: string }[]).map((p) => (
                  <li key={p.ref}>
                    <span className="font-medium text-accent">{p.ref}</span>
                    {p.why ? ` — ${p.why}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {(analysis.articles as { ref: string; why?: string }[] | undefined)?.length ? (
            <div className="mb-3">
              <p className="label-mono text-muted">Articles</p>
              <ul className="mt-1.5 space-y-1">
                {(analysis.articles as { ref: string; why?: string }[]).map((a) => (
                  <li key={a.ref}>
                    <span className="font-medium">{a.ref}</span>
                    {a.why ? ` — ${a.why}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {doc.extracted_preview && (
            <div className="ata-prose rounded-lg bg-surface p-3 text-xs text-muted">
              <Markdown text={doc.extracted_preview} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
