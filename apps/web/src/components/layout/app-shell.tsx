"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Briefcase,
  Clock,
  HelpCircle,
  History,
  Loader2,
  LogOut,
  MessageSquare,
  Mic,
  Plus,
  Settings,
} from "lucide-react";
import type { Conversation } from "@ata/shared-types";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CONVERSATIONS_CHANGED } from "@/lib/events";
import { LogoMark } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/talk", label: "Talk", icon: Mic },
  { href: "/cases", label: "Cases", icon: Briefcase },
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
      .then((res) => setItems(res.items.slice(0, 24)))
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
    return <p className="px-3 text-xs text-muted">No conversations yet.</p>;
  }
  return (
    <div className="space-y-0.5">
      {items.map((c) => (
        <Link
          key={c.id}
          href={`/talk?c=${c.id}`}
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition",
            activeId === c.id
              ? "bg-surface-2 font-medium text-foreground"
              : "text-muted hover:bg-surface-2/80 hover:text-foreground",
          )}
        >
          <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-50" />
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
  const showRecents = pathname.startsWith("/talk") || pathname.startsWith("/history");

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="bg-app flex h-[100dvh] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <LogoMark className="h-10 w-10 rounded-lg" />
          <Loader2 className="h-4 w-4 animate-spin text-muted" />
        </div>
      </div>
    );
  }

  const newChat = () => router.push(`/talk?new=${Date.now()}`);

  return (
    <div className="bg-app h-full min-h-0 overflow-hidden text-foreground">
      <div className="flex h-full min-h-0">
        {/* Harvey-style slim icon rail */}
        <aside className="relative z-30 hidden h-full w-[56px] shrink-0 flex-col items-center border-r border-border bg-surface py-3 md:flex">
          <Link href="/talk" className="mb-4" title="A.T.A.">
            <LogoMark className="h-8 w-8 rounded-md" />
          </Link>

          <button
            type="button"
            onClick={newChat}
            title="New conversation"
            className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground transition hover:opacity-90"
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} />
          </button>

          <nav className="flex flex-1 flex-col items-center gap-1">
            {nav.map((item) => {
              const active = pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-lg transition",
                    active
                      ? "bg-accent/10 text-accent"
                      : "text-muted hover:bg-surface-2 hover:text-foreground",
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto flex flex-col items-center gap-1">
            <ThemeToggle className="!h-9 !w-9" />
            <Link
              href="/settings"
              title="Help"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-foreground"
            >
              <HelpCircle className="h-[18px] w-[18px]" />
            </Link>
            <button
              type="button"
              title="Sign out"
              onClick={() => {
                logout();
                router.push("/login");
              }}
              className="mt-1 flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-danger"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-[10px] font-semibold text-accent-foreground">
                {initials(user.full_name, user.email)}
              </span>
            </button>
          </div>
        </aside>

        {/* Secondary recents column (Talk / History) */}
        {showRecents && (
          <aside className="relative z-20 hidden h-full w-[240px] shrink-0 flex-col border-r border-border bg-surface lg:flex">
            <div className="flex items-center justify-between px-4 pb-2 pt-4">
              <p className="text-sm font-semibold tracking-tight">A.T.A.</p>
              <Clock className="h-3.5 w-3.5 text-muted" />
            </div>
            <p className="px-4 pb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted">Recent</p>
            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
              <Suspense fallback={null}>
                <RecentChats />
              </Suspense>
            </div>
            <div className="border-t border-border px-3 py-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent text-[10px] font-semibold text-accent-foreground">
                  {initials(user.full_name, user.email)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold">{user.full_name || "Account"}</p>
                  <p className="truncate text-[11px] text-muted">{user.email}</p>
                </div>
                <button
                  type="button"
                  aria-label="Sign out"
                  onClick={() => {
                    logout();
                    router.push("/login");
                  }}
                  className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-danger"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </aside>
        )}

        <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden pb-[64px] md:pb-0">
          <motion.main
            key={pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden"
          >
            {children}
          </motion.main>
        </div>
      </div>

      <nav className="glass fixed inset-x-0 bottom-0 z-40 border-t border-border md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-4 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2">
          {nav.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg py-1 text-[10px] font-semibold transition",
                  active ? "text-accent" : "text-muted",
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-12 items-center justify-center rounded-full transition",
                    active ? "bg-accent/10" : "",
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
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
