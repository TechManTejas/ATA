"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, Check, Loader2, Mic } from "lucide-react";
import { SUPPORTED_LANGUAGES } from "@ata/shared-types";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function OnboardingPage() {
  const { user, refreshUser } = useAuth();
  const router = useRouter();
  const [language, setLanguage] = useState(user?.preferred_language || "en");
  const [voiceConsent, setVoiceConsent] = useState(true);
  const [loading, setLoading] = useState(false);

  async function finish() {
    setLoading(true);
    try {
      await api.updateMe({ preferred_language: language, onboarding_completed: true, voice_consent: voiceConsent });
      await refreshUser();
      router.replace("/talk");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-5 py-10 md:py-16">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <p className="label-mono text-accent">Step 1 of 1 · Personalise</p>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">
            Which language feels like home{user?.full_name ? `, ${user.full_name.split(" ")[0]}` : ""}?
          </h1>
          <p className="mt-3 max-w-xl text-muted">
            A.T.A. starts in this language and automatically follows you if you switch, including Hinglish.
          </p>
        </motion.div>

        <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
          {SUPPORTED_LANGUAGES.map((l, i) => {
            const active = language === l.code;
            return (
              <motion.button
                key={l.code}
                type="button"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.025 }}
                onClick={() => setLanguage(l.code)}
                className={cn(
                  "relative rounded-2xl border p-4 text-left transition",
                  active
                    ? "border-accent bg-accent/10 shadow-soft"
                    : "border-border bg-surface hover:-translate-y-0.5 hover:border-accent/40",
                )}
              >
                {active && (
                  <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-accent-foreground">
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                )}
                <div className="font-display text-lg font-bold">{l.native}</div>
                <div className="mt-0.5 text-xs text-muted">{l.name}</div>
              </motion.button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setVoiceConsent((v) => !v)}
          className={cn(
            "mt-8 flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition",
            voiceConsent ? "border-accent/40 bg-accent/[0.06]" : "border-border bg-surface",
          )}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <Mic className="h-5 w-5" />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-semibold">Enable voice conversations</span>
            <span className="mt-0.5 block text-xs text-muted">
              Use your microphone to talk to A.T.A. You can always type instead.
            </span>
          </span>
          <span className={cn("relative h-6 w-11 rounded-full transition", voiceConsent ? "bg-accent" : "bg-surface-2")}>
            <span
              className={cn(
                "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all",
                voiceConsent ? "left-[22px]" : "left-0.5",
              )}
            />
          </span>
        </button>

        <Button size="lg" variant="accent" className="mt-8 w-full sm:w-auto" onClick={() => void finish()} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Start talking <ArrowRight className="h-4 w-4" /></>}
        </Button>
      </div>
    </div>
  );
}
