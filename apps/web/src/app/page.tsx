"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Globe2, Landmark, MessageCircleQuestion, Mic, Search, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Logo, LogoMark } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const languages = ["English", "हिन्दी", "मराठी", "বাংলা", "தமிழ்", "తెలుగు", "ಕನ್ನಡ", "മലയാളം", "ગુજરાતી", "ਪੰਜਾਬੀ", "ଓଡ଼ିଆ", "অসমীয়া", "اردو"];

const features = [
  { icon: Mic, title: "Talk, don't type", body: "Describe your problem out loud. A.T.A. listens, understands and speaks the answer back." },
  { icon: MessageCircleQuestion, title: "Asks the right questions", body: "Like a good lawyer, it clarifies your state, situation and timeline before advising." },
  { icon: Search, title: "Live legal research", body: "Searches official sources in real time, so guidance reflects the current law." },
  { icon: Landmark, title: "Constitution-grounded", body: "Every answer cites the relevant Articles, Acts and sections, with links." },
  { icon: Globe2, title: "13 Indian languages", body: "Switch languages mid-conversation. Replies always follow the language you used." },
  { icon: ShieldCheck, title: "Private by design", body: "Deletable history, and no training on your conversations without consent." },
];

const pillars = [
  {
    letter: "A",
    word: "Awaaz",
    native: "आवाज़",
    meaning: "Your Voice",
    body: "Speak your problem the way you would to a friend, in your own language. No forms, no legal jargon.",
  },
  {
    letter: "T",
    word: "Tathya",
    native: "तथ्य",
    meaning: "Your Knowledge",
    body: "Facts you can trust: the Constitution, the exact Act and section, and official sources, every time.",
  },
  {
    letter: "A",
    word: "Adhikar",
    native: "अधिकार",
    meaning: "Your Rights",
    body: "Clear next steps to claim what is yours: the right office, helpline and complaint to file.",
  },
];

const stats = [
  { value: "13", label: "Indian languages" },
  { value: "24/7", label: "Always available" },
  { value: "₹0", label: "Cost to ask" },
  { value: "<60s", label: "To a cited answer" },
];

const steps = [
  { title: "Speak your situation", body: "In any language, in your own words." },
  { title: "Answer a quick question", body: "Only what's needed: where, when, who." },
  { title: "Get rights and next steps", body: "With the law, helplines and official links." },
];

export default function Home() {
  const { user } = useAuth();
  const cta = user ? { href: "/talk", label: "Open A.T.A." } : { href: "/register", label: "Start for free" };

  return (
    <div className="bg-app min-h-[100dvh] overflow-x-hidden text-foreground">
      <header className="glass sticky top-0 z-40 border-b border-border">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm text-muted md:flex">
            <a href="#product" className="transition hover:text-foreground">Product</a>
            <a href="#how" className="transition hover:text-foreground">How it works</a>
            <a href="#languages" className="transition hover:text-foreground">Languages</a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {!user && (
              <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Sign in
              </Link>
            )}
            <Link href={cta.href} className={buttonVariants({ variant: "accent", size: "sm" })}>
              {user ? "Open app" : "Get started"}
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-12 px-5 pb-20 pt-16 md:pt-24 lg:grid-cols-[1.15fr_1fr] lg:items-center">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
          <p className="label-mono flex items-center gap-2 text-accent">
            <span className="h-1.5 w-1.5 bg-accent" /> Legal aid, reimagined for Bharat
          </p>
          <h1 className="mt-6 font-display text-[44px] font-semibold leading-[1.02] tracking-[-0.04em] md:text-[68px]">
            Know your rights.
            <br />
            <span className="text-accent">In your own voice.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
            A.T.A. is a voice-first legal assistant for every Indian. Speak in any of 13 languages and get clear, cited
            guidance, from the Constitution to the exact Act and helpline.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href={cta.href} className={cn(buttonVariants({ size: "lg", variant: "accent" }), "h-[52px] px-7")}>
              <Mic className="h-4 w-4" /> {cta.label}
            </Link>
            {!user && (
              <Link href="/login" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "h-[52px]")}>
                I have an account <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
          <p className="label-mono mt-8 text-muted">General legal information · not a substitute for a lawyer</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="shadow-elevated overflow-hidden rounded-2xl border border-border bg-surface"
        >
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <span className="label-mono text-muted">Conversation · Pune, MH</span>
            <span className="label-mono flex items-center gap-1.5 text-success">
              <span className="h-1.5 w-1.5 rounded-full bg-success" /> Live
            </span>
          </div>
          <div className="space-y-4 p-5">
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-3 text-[15px] text-primary-foreground">
                माझ्या मालकाने दोन महिने पगार दिला नाही. मी काय करू?
              </div>
            </div>
            <div className="flex gap-3">
              <LogoMark className="h-8 w-8" />
              <div className="flex-1 rounded-xl border border-border bg-background px-4 py-3.5 text-[14px] leading-relaxed">
                <p className="label-mono text-accent">कायदा आणि अधिकार</p>
                <p className="mt-1.5 text-foreground/90">
                  <strong>वेतन संहिता, 2019</strong> नुसार वेळेवर पगार मिळणे हा तुमचा हक्क आहे. <strong>कलम 21</strong>{" "}
                  सन्मानाने जगण्याचा अधिकार देतो.
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {["labour.gov.in", "mahakamgar.gov.in", "samadhan.labour.gov.in"].map((s, i) => (
                    <span key={s} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2 py-0.5 text-xs text-muted">
                      <span className="font-mono text-[10px] text-accent">{i + 1}</span>
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="mt-5 font-display text-[40px] font-semibold leading-[1.05] tracking-[-0.035em] md:text-[64px]">
            Awaaz. Tathya. Adhikar.
          </h2>
          <p className="mt-3 font-display text-2xl tracking-[-0.02em] text-accent md:text-[32px]">
            Your Voice. Your Knowledge. Your Rights.
          </p>

          <div className="mt-14 grid gap-10 md:grid-cols-3">
            {pillars.map((p) => (
              <motion.div
                key={p.word}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                className="border-t-2 border-accent pt-5"
              >
                <div className="flex items-baseline gap-4">
                  <span className="font-display text-6xl font-semibold leading-none text-accent">{p.letter}</span>
                  <div>
                    <p className="font-display text-2xl font-semibold tracking-[-0.02em]">{p.word}</p>
                    <p className="label-mono mt-1 text-muted">
                      {p.native} · {p.meaning}
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-muted">{p.body}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-surface">
        <div className="mx-auto grid max-w-6xl grid-cols-2 md:grid-cols-4">
          {stats.map((s, i) => (
            <div key={s.label} className={cn("px-5 py-8", i > 0 && "md:border-l md:border-border", i % 2 === 1 && "border-l border-border")}>
              <p className="font-display text-4xl font-semibold tracking-[-0.03em]">{s.value}</p>
              <p className="label-mono mt-2 text-muted">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="product" className="mx-auto max-w-6xl px-5 py-24">
        <div className="grid gap-6 md:grid-cols-[1fr_1.4fr] md:items-end">
          <div>
            <p className="label-mono text-accent">01 — Product</p>
            <h2 className="mt-4 font-display text-4xl font-semibold tracking-[-0.03em] md:text-5xl">
              A lawyer's clarity.
              <br />A friend's patience.
            </h2>
          </div>
          <p className="max-w-lg text-muted md:justify-self-end">
            Built for people who have never spoken to a lawyer. A.T.A. turns a worried voice note into a plan of action you can
            actually follow.
          </p>
        </div>
        <div className="mt-14 grid overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3" style={{ gap: 1 }}>
          {features.map((f, i) => {
            const Icon = f.icon;
            return (
              <motion.div
                key={f.title}
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ delay: i * 0.04 }}
                className="group bg-surface p-7 transition hover:bg-background"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5 text-accent" strokeWidth={1.8} />
                  <span className="label-mono text-muted/70">{String(i + 1).padStart(2, "0")}</span>
                </div>
                <h3 className="mt-8 font-display text-lg font-semibold tracking-[-0.01em]">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{f.body}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      <section id="how" className="border-t border-border">
        <div className="mx-auto max-w-6xl px-5 py-24">
          <p className="label-mono text-accent">02 — How it works</p>
          <div className="mt-10 grid gap-10 md:grid-cols-3">
            {steps.map((s, i) => (
              <div key={s.title} className="border-t-2 border-foreground pt-5">
                <p className="label-mono text-muted">Step {String(i + 1).padStart(2, "0")}</p>
                <p className="mt-3 font-display text-2xl font-semibold tracking-[-0.02em]">{s.title}</p>
                <p className="mt-2 text-sm text-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="languages" className="border-y border-border bg-surface py-10">
        <p className="label-mono text-center text-muted">03 — Speaks your language</p>
        <div className="mx-auto mt-6 flex max-w-5xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-5 font-display text-xl text-foreground/70">
          {languages.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-24">
        <div className="relative overflow-hidden rounded-2xl bg-[rgb(128_24_40)] px-8 py-16 text-white md:px-14 dark:bg-[rgb(70_12_22)]">
          <div className="bg-grid pointer-events-none absolute inset-0 opacity-50 [--foreground:255_255_255]" />
          <div className="relative flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="label-mono text-[rgb(255_190_196)]">Free · Private · Multilingual</p>
              <h2 className="mt-4 max-w-xl font-display text-4xl font-semibold leading-[1.05] tracking-[-0.03em] md:text-5xl">
                Know your rights in the next 60 seconds.
              </h2>
            </div>
            <Link
              href={cta.href}
              className="inline-flex h-[52px] shrink-0 items-center gap-2 rounded-xl bg-white px-7 text-[15px] font-semibold text-[rgb(128_24_40)] transition hover:bg-[rgb(255_236_238)]"
            >
              {cta.label} <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-5 py-10 sm:flex-row sm:items-center">
          <Logo size="sm" showTagline />
          <p className="label-mono text-muted">© 2026 A.T.A. · General legal information only</p>
        </div>
      </footer>
    </div>
  );
}
