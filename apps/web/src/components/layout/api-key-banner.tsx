"use client";

import { useEffect, useState } from "react";
import { KeyRound, X } from "lucide-react";
import { api } from "@/lib/api";

const DISMISS_KEY = "ata_api_key_banner_dismissed";

export function ApiKeyBanner() {
  const [message, setMessage] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && sessionStorage.getItem(DISMISS_KEY) === "1") {
      setDismissed(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const check = () => {
      void api
        .health()
        .then((h) => {
          if (cancelled) return;
          if (!h.llm_provider_configured) {
            setMessage(
              h.llm_message ||
                "API key is not there — add an API key to move forward",
            );
          } else {
            setMessage(null);
          }
        })
        .catch(() => {
          /* API still starting — main screen stays usable; banner appears once health responds */
        });
    };
    check();
    const id = window.setInterval(check, 30000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  if (dismissed || !message) return null;

  return (
    <div
      role="status"
      className="relative z-50 flex items-start gap-3 border-b border-amber-500/30 bg-amber-500/15 px-4 py-2.5 text-sm text-foreground md:px-6"
    >
      <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{message}</p>
        <p className="mt-0.5 text-xs text-muted">
          Set <code className="rounded bg-surface-2 px-1">GEMINI_API_KEY</code> (or OpenAI / Anthropic) in{" "}
          <code className="rounded bg-surface-2 px-1">.env</code>, then restart. Features that need a key show{" "}
          <span className="font-medium">key not set</span> until then.
        </p>
      </div>
      <button
        type="button"
        aria-label="Dismiss"
        className="rounded-md p-1 text-muted hover:bg-surface-2 hover:text-foreground"
        onClick={() => {
          sessionStorage.setItem(DISMISS_KEY, "1");
          setDismissed(true);
        }}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
