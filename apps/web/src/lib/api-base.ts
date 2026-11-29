/**
 * Resolve the FastAPI base URL for browser and server runtimes.
 *
 * - Browser / same-origin Vercel: empty string → `/api/*`, `/health`, `/ws/*`
 *   hit top-level rewrites to the `backend` service.
 * - Explicit override: `NEXT_PUBLIC_API_URL` (local Docker, separate API host).
 * - Server-only (RSC / Route Handlers): `BACKEND_URL` from the Vercel service
 *   binding (injected at runtime — do not set manually).
 */
export function resolveApiBaseUrl(): string {
  const publicUrl = (process.env.NEXT_PUBLIC_API_URL || "").trim().replace(/\/$/, "");
  if (publicUrl) return publicUrl;

  if (typeof window === "undefined") {
    const bound = (process.env.BACKEND_URL || "").trim().replace(/\/$/, "");
    if (bound) return bound;
  }

  return "";
}

export function resolveWsBaseUrl(): string {
  const httpBase = resolveApiBaseUrl();
  if (!httpBase) {
    if (typeof window !== "undefined") {
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      return `${proto}//${window.location.host}`;
    }
    return "";
  }
  return httpBase.replace(/^http/, "ws");
}
