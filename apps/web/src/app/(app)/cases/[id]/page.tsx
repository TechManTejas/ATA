"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type { CaseDetail, CaseDocument } from "@ata/shared-types";
import { api } from "@/lib/api";
import { notifyConversationsChanged } from "@/lib/events";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { CaseCommandCenter } from "@/components/cases/case-command-center";

export default function CaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const confirm = useConfirm();
  const [caseData, setCaseData] = useState<CaseDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [talking, setTalking] = useState(false);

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

  async function onUpload(files: FileList | null, docKind = "evidence") {
    if (!files?.length || uploading || !caseData) return;
    const canEdit = (caseData.my_role || "owner") === "owner" || caseData.my_role === "editor";
    if (!canEdit) return;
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
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Opening matter…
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

  const canEdit = (caseData.my_role || "owner") === "owner" || caseData.my_role === "editor";

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      {error && (
        <p className="shrink-0 border-b border-danger/20 bg-danger/10 px-5 py-2 text-sm text-danger md:px-8">{error}</p>
      )}
      <CaseCommandCenter
        caseData={caseData}
        onRefresh={() => void load()}
        onTalk={() => void startTalk()}
        talking={talking}
        onDeleteCase={() => void removeCase()}
        onUpload={(files, docKind) => void onUpload(files, docKind)}
        uploading={uploading}
        onRemoveDoc={(doc) => void removeDoc(doc)}
        canEdit={canEdit}
      />
    </div>
  );
}
