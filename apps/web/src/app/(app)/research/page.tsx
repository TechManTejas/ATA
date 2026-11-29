"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/** Research Lab is folded into each Case command center — redirect. */
export default function ResearchRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/cases");
  }, [router]);

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <Loader2 className="h-5 w-5 animate-spin text-muted" />
      <p className="max-w-sm text-sm text-muted">
        Research lives inside each matter now. Open a case to run research, precedents, drafting, and analysis together.
      </p>
    </div>
  );
}
