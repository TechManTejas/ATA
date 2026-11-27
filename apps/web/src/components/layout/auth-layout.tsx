"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { BookOpenCheck, Globe2, Mic, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Logo, LogoMark } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";

const points = [
  { icon: Mic, title: "Voice-first", body: "Speak naturally. A.T.A. listens and answers out loud." },
  { icon: Globe2, title: "13 Indian languages", body: "Hindi, Marathi, Tamil, Bengali and more, switching mid-chat." },
  { icon: BookOpenCheck, title: "Grounded in law", body: "Constitution articles, statutes and official links in every answer." },
  { icon: ShieldCheck, title: "Private by default", body: "Your conversations are never used for training without consent." },
];

export function AuthLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  const checked = useRef(false);

  // Only bounce users who arrive already signed in; after a fresh login/register
  // the page itself decides where to go (e.g. /onboarding).
  useEffect(() => {
    if (loading || checked.current) return;
    checked.current = true;
    if (user) router.replace("/talk");
  }, [loading, user, router]);

  return (
    <div className="bg-app min-h-[100dvh] text-foreground lg:h-[100dvh] lg:overflow-hidden">
      <div className="mx-auto grid min-h-[100dvh] max-w-[1280px] lg:h-full lg:min-h-0 lg:grid-cols-[1.05fr_1fr]">
        <aside className="relative hidden min-h-0 p-4 lg:flex lg:flex-col">
          <div className="relative flex h-full flex-col overflow-hidden rounded-2xl bg-[rgb(128_24_40)] px-9 py-[4vh] text-white dark:bg-[rgb(70_12_22)]">
            <div className="bg-grid pointer-events-none absolute inset-0 opacity-60 [--foreground:255_255_255]" />
            <div className="relative flex items-center justify-between">
              <Link href="/" className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-[rgb(128_24_40)]">
                  <LogoMark className="h-9 w-9 bg-transparent text-[rgb(128_24_40)]" />
                </span>
                <span className="font-display text-lg font-semibold tracking-[-0.02em]">A.T.A.</span>
              </Link>
              <span className="label-mono text-white/60">Est. 2026 · India</span>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="relative mt-auto"
            >
              <p className="label-mono text-[rgb(255_190_196)]">Awaaz · Tathya · Adhikar</p>
              <h2 className="mt-3 font-display text-[clamp(30px,5.6vh,52px)] font-semibold leading-[1.02] tracking-[-0.035em]">
                Your voice.
                <br />
                Your knowledge.
                <br />
                <span className="text-[rgb(255_190_196)]">Your rights.</span>
              </h2>

              <ol className="mt-[4.5vh] divide-y divide-white/15 border-y border-white/15">
                {points.map((p, i) => {
                  const Icon = p.icon;
                  return (
                    <li key={p.title} className="flex items-start gap-4 py-[1.4vh]">
                      <span className="label-mono w-6 pt-0.5 text-white/50">{String(i + 1).padStart(2, "0")}</span>
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[rgb(255_190_196)]" />
                      <div>
                        <p className="text-sm font-semibold">{p.title}</p>
                        <p className="mt-0.5 text-[13px] leading-relaxed text-white/65">{p.body}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </motion.div>
          </div>
        </aside>

        <main className="relative flex min-h-0 flex-col px-6 py-4 sm:px-10">
          <div className="flex shrink-0 items-center justify-between">
            <Link href="/" className="lg:invisible">
              <Logo size="sm" />
            </Link>
            <ThemeToggle />
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center py-6 lg:py-2">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-[400px]"
            >
              {children}
            </motion.div>
          </div>
          <p className="shrink-0 text-center text-xs text-muted">
            General legal information · not a substitute for a lawyer
          </p>
        </main>
      </div>
    </div>
  );
}
