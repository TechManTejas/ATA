"use client";

import { createApiClient } from "@ata/api-client";
import { resolveApiBaseUrl, resolveWsBaseUrl } from "@/lib/api-base";

export function getTokens() {
  if (typeof window === "undefined") return { access: null, refresh: null };
  return {
    access: localStorage.getItem("ata_access"),
    refresh: localStorage.getItem("ata_refresh"),
  };
}

export function setTokens(access: string, refresh: string) {
  localStorage.setItem("ata_access", access);
  localStorage.setItem("ata_refresh", refresh);
}

export function clearTokens() {
  localStorage.removeItem("ata_access");
  localStorage.removeItem("ata_refresh");
}

export const api = createApiClient({
  baseUrl: resolveApiBaseUrl(),
  getAccessToken: () => getTokens().access,
  onUnauthorized: () => {
    clearTokens();
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.href = "/login";
    }
  },
});

export function wsUrl(conversationId: string, token: string) {
  const base = resolveWsBaseUrl();
  return `${base}/ws/conversations/${conversationId}?token=${encodeURIComponent(token)}`;
}
