"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Briefcase, History, Loader2, LogOut, MessageSquare, Mic, Plus, Scale, Settings } from "lucide-react";
import type { Conversation } from "@ata/shared-types";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CONVERSATIONS_CHANGED } from "@/lib/events";
import { Logo, LogoMark } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/talk", label: "Talk", icon: Mic },
  { href: "/cases", label: "Cases", icon: Briefcase },
  { href: "/research", label: "Research", icon: Scale },
  { href: "/history", label: "History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

function initials(name?: string | null, email?: string | null) {
  const src = (name || email || "U").trim();
  const parts = src.split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] || "U") + (parts[1]?.[0] || "")).toUpperCase();
}

function RecentChats() {
  const params = useSearchParams();
  const pathname = usePathname();
  const activeId = pathname.startsWith("/talk") ? params.get("c") : null;
  const [items, setItems] = useState<Conversation[] | null>(null);

  const load = useCallback(() => {
    api
      .listConversations()
      .then((res) => setItems(res.items.slice(0, 8)))
      .catch(() => setItems([]));
  }, []);

  useEffect(() => {
    load();
    window.addEventListener(CONVERSATIONS_CHANGED, load);
    return () => window.removeEventListener(CONVERSATIONS_CHANGED, load);
  }, [load]);

  if (items === null) {
    return (
      <div className="space-y-2 px-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-8 animate-pulse rounded-lg bg-surface-2" />
        ))}
      </div>
    );
  }
  if (items.length === 0) {
    return <p className="px-3 text-xs text-muted">Your conversations will appear here.</p>;
  }
  return (
    <div className="space-y-0.5">
      {items.map((c) => (
        <Link
          key={c.id}
          href={`/talk?c=${c.id}`}
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition",
            activeId === c.id
              ? "bg-surface-2 font-semibold text-foreground"
              : "text-muted hover:bg-surface-2/70 hover:text-foreground",
          )}
        >
          <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-60" />
          <span className="truncate">{c.title}</span>
        </Link>
      ))}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="bg-app flex h-[100dvh] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <LogoMark className="h-12 w-12 rounded-2xl" />
          <Loader2 className="h-4 w-4 animate-spin text-muted" />
        </div>
      </div>
    );
  }

  const newChat = () => router.push(`/talk?new=${Date.now()}`);

  return (
    <div className="bg-app h-[100dvh] overflow-hidden text-foreground">
      <div className="flex h-full">
        <aside className="relative z-20 hidden h-full w-[272px] shrink-0 flex-col border-r border-border bg-surface md:flex">
          <div className="flex items-center justify-between px-5 pb-4 pt-5">
            <Link href="/talk">
              <Logo showTagline />
            </Link>
            <ThemeToggle />
          </div>

          <div className="px-3">
            <button
              type="button"
              onClick={newChat}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90 active:scale-[0.99]"
            >
              <Plus className="h-4 w-4" /> New conversation
            </button>
          </div>

          <nav className="mt-4 space-y-0.5 px-3">
            {nav.map((item) => {
              const active = pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                    active
                      ? "bg-accent/10 text-accent"
                      : "text-muted hover:bg-surface-2 hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={2.2} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-6 flex min-h-0 flex-1 flex-col">
            <p className="px-6 pb-2 label-mono text-muted/80">Recent</p>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
              <Suspense fallback={null}>
                <RecentChats />
              </Suspense>
            </div>
          </div>

          <div className="border-t border-border/70 p-3">
            <div className="flex items-center gap-3 rounded-xl px-2 py-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-xs font-semibold text-accent-foreground">
                {initials(user.full_name, user.email)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{user.full_name || "Your account"}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
              <button
                type="button"
                aria-label="Sign out"
                onClick={() => {
                  logout();
                  router.push("/login");
                }}
                className="rounded-lg p-2 text-muted transition hover:bg-surface-2 hover:text-danger"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </aside>

        <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden pb-[72px] md:pb-0">
          <motion.main
            key={pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden"
          >
            {children}
          </motion.main>
        </div>
      </div>

      <nav className="glass fixed inset-x-0 bottom-0 z-40 border-t border-border/70 md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5 px-1 pb-[max(env(safe-area-inset-bottom),8px)] pt-2">
          {nav.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition",
                  active ? "text-accent" : "text-muted",
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-14 items-center justify-center rounded-full transition",
                    active ? "bg-accent/10" : "",
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
                </span>
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
