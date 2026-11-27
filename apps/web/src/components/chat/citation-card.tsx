import type { Citation } from "@ata/shared-types";
import { ArrowUpRight } from "lucide-react";
import { prettyUrl } from "@/components/chat/markdown";

function sourceLabel(c: Citation) {
  const host = prettyUrl(c.source_url);
  // Gemini grounding returns redirect URLs; the title carries the real domain
  if (host.includes("vertexaisearch") || host.includes("googleusercontent")) return c.title || "Web source";
  return host;
}

export function SourceChip({ citation, index }: { citation: Citation; index: number }) {
  return (
    <a
      href={citation.source_url}
      target="_blank"
      rel="noreferrer"
      title={citation.title}
      className="group inline-flex max-w-full items-center gap-2 rounded-md border border-border bg-background py-1 pl-1 pr-2.5 text-xs font-medium text-foreground/80 transition hover:border-accent hover:text-foreground"
    >
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-accent-soft font-mono text-[10px] text-accent">
        {index + 1}
      </span>
      <span className="truncate">{sourceLabel(citation)}</span>
      <ArrowUpRight className="h-3 w-3 shrink-0 text-muted transition group-hover:text-accent" />
    </a>
  );
}

/** Kept for compatibility with older imports. */
export function CitationCard({ citation }: { citation: Citation }) {
  return <SourceChip citation={citation} index={0} />;
}
