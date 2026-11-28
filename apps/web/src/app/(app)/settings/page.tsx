"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Globe2, Loader2, LogOut, Mic, Palette, Shield, ShieldAlert, Volume2 } from "lucide-react";
import { SUPPORTED_LANGUAGES } from "@ata/shared-types";
import { api, clearTokens } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getAutoSpeak, setAutoSpeakPref } from "@/lib/events";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Select } from "@/components/ui/input";
import { ThemeSegmented } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

function Section({
  icon: Icon,
  title,
  description,
  children,
  tone = "default",
}: {
  icon: typeof Mic;
  title: string;
  description: string;
  children: React.ReactNode;
  tone?: "default" | "danger";
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border bg-surface p-5 shadow-soft md:p-6",
        tone === "danger" ? "border-danger/30" : "border-border/80",
      )}
    >
      <div className="flex items-start gap-3.5">
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            tone === "danger" ? "bg-danger/10 text-danger" : "bg-accent/10 text-accent",
          )}
        >
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-base font-bold">{title}</h2>
          <p className="mt-0.5 text-sm text-muted">{description}</p>
          <div className="mt-4">{children}</div>
        </div>
      </div>
    </section>
  );
}

function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      className="flex w-full items-center gap-4 rounded-2xl border border-border bg-surface-2/50 px-4 py-3 text-left transition hover:border-accent/40"
    >
      <span className="flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="mt-0.5 block text-xs text-muted">{hint}</span>
      </span>
      <span className={cn("relative h-6 w-11 shrink-0 rounded-full transition", on ? "bg-accent" : "bg-border")}>
        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", on ? "left-[22px]" : "left-0.5")} />
      </span>
    </button>
  );
}

export default function SettingsPage() {
  const { user, refreshUser, logout } = useAuth();
  const router = useRouter();
  const confirm = useConfirm();
  const [language, setLanguage] = useState(user?.preferred_language || "en");
  const [voiceConsent, setVoiceConsent] = useState(!!user?.voice_consent);
  const [trainingConsent, setTrainingConsent] = useState(!!user?.training_consent);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [trust, setTrust] = useState<{
    data_region: string;
    encryption_at_rest: boolean;
    note: string;
  } | null>(null);

  useEffect(() => setAutoSpeak(getAutoSpeak()), []);
  useEffect(() => {
    void api.getTrustStatus().then(setTrust).catch(() => setTrust(null));
  }, []);
  useEffect(() => {
    setTrainingConsent(!!user?.training_consent);
    setVoiceConsent(!!user?.voice_consent);
  }, [user?.training_consent, user?.voice_consent]);

  const dirty =
    language !== (user?.preferred_language || "en") ||
    voiceConsent !== !!user?.voice_consent ||
    trainingConsent !== !!user?.training_consent;

  async function save() {
    setSaving(true);
    try {
      await api.updateMe({
        preferred_language: language,
        voice_consent: voiceConsent,
        training_consent: trainingConsent,
      });
      await refreshUser();
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    } finally {
      setSaving(false);
    }
  }

  async function deleteAccount() {
    const ok = await confirm({
      title: "Delete your account?",
      description: "Your account and every conversation will be permanently deleted. This cannot be undone.",
      confirmLabel: "Delete account",
      destructive: true,
    });
    if (!ok) return;
    const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    const token = localStorage.getItem("ata_access");
    await fetch(`${API_URL}/api/auth/me`, {
      method: "DELETE",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    clearTokens();
    logout();
    router.push("/register");
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-5 py-8 md:px-8 md:py-12">
        <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">Settings</h1>
        <p className="mt-1.5 text-sm text-muted">Signed in as {user?.email}</p>

        <div className="mt-8 space-y-4">
          <Section icon={Palette} title="Appearance" description="Choose light, dark, or match your device.">
            <ThemeSegmented />
          </Section>

          <Section icon={Globe2} title="Language" description="A.T.A. starts here and follows you whenever you switch languages.">
            <Select value={language} onChange={(e) => setLanguage(e.target.value)}>
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} · {l.native}
                </option>
              ))}
            </Select>
          </Section>

          <Section icon={Volume2} title="Voice" description="Control how A.T.A. listens and speaks.">
            <div className="space-y-2.5">
              <Toggle
                on={autoSpeak}
                onChange={(v) => {
                  setAutoSpeak(v);
                  setAutoSpeakPref(v);
                }}
                label="Read answers aloud"
                hint="Saved on this device. Tap the orb any time to stop speech."
              />
              <Toggle on={voiceConsent} onChange={setVoiceConsent} label="Microphone consent" hint="Allow voice input for conversations." />
            </div>
          </Section>

          <Section
            icon={Shield}
            title="Privacy & trust"
            description="India data residency, encryption at rest, and training controls."
          >
            <div className="space-y-2.5">
              <div className="rounded-2xl border border-border bg-surface-2/50 px-4 py-3 text-sm">
                <p>
                  Data region:{" "}
                  <span className="font-semibold">{trust?.data_region || "IN"}</span>
                </p>
                <p className="mt-1">
                  Encryption at rest:{" "}
                  <span className="font-semibold">
                    {trust?.encryption_at_rest ? "enabled" : "set DATA_ENCRYPTION_KEY to enable"}
                  </span>
                </p>
                <p className="mt-2 text-xs text-muted">
                  {trust?.note ||
                    "Client data stays in India by default. Exports require human-in-loop review."}
                </p>
              </div>
              <Toggle
                on={trainingConsent}
                onChange={setTrainingConsent}
                label="Allow provider training on my prompts"
                hint="Off by default. When off, A.T.A. marks requests as no-train / privileged."
              />
            </div>
          </Section>

          {dirty && (
            <div className="glass shadow-elevated sticky bottom-4 flex items-center justify-between gap-3 rounded-2xl border border-border p-3 pl-4">
              <p className="text-sm font-medium">You have unsaved changes</p>
              <Button size="sm" variant="accent" onClick={() => void save()} disabled={saving}>
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save changes"}
              </Button>
            </div>
          )}
          {saved && (
            <p className="flex items-center gap-1.5 text-sm font-medium text-success">
              <Check className="h-4 w-4" /> Preferences saved
            </p>
          )}

          <Section icon={LogOut} title="Session" description="Sign out of A.T.A. on this device.">
            <Button
              variant="outline"
              onClick={() => {
                logout();
                router.push("/login");
              }}
            >
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </Section>

          <Section icon={ShieldAlert} tone="danger" title="Delete account" description="Permanently erase your profile and every conversation.">
            <Button variant="danger" onClick={() => void deleteAccount()}>
              Delete my data
            </Button>
          </Section>
        </div>
      </div>
    </div>
  );
}
