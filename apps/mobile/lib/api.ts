import * as SecureStore from "expo-secure-store";
import { createApiClient } from "@ata/api-client";

// On a physical device, localhost is the phone — set EXPO_PUBLIC_API_URL to your PC LAN IP.
const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://10.244.44.212:8000";

export async function getAccessToken() {
  return SecureStore.getItemAsync("ata_access");
}

export async function setTokens(access: string, refresh: string) {
  await SecureStore.setItemAsync("ata_access", access);
  await SecureStore.setItemAsync("ata_refresh", refresh);
}

export async function clearTokens() {
  await SecureStore.deleteItemAsync("ata_access");
  await SecureStore.deleteItemAsync("ata_refresh");
}

export const api = createApiClient({
  baseUrl: API_URL,
  getAccessToken: () => {
    // sync accessor used by client; mobile callers should prefer authenticated helpers
    return null;
  },
});

export async function authedFetch<T>(fn: (token: string) => Promise<T>): Promise<T> {
  const token = await getAccessToken();
  if (!token) throw new Error("Not authenticated");
  const client = createApiClient({
    baseUrl: API_URL,
    getAccessToken: () => token,
  });
  return fn as unknown as T;
}

export function createAuthedClient() {
  return createApiClient({
    baseUrl: API_URL,
    getAccessToken: () => {
      // placeholder — use withMobileApi below
      return null;
    },
  });
}

export async function withMobileApi() {
  const token = await getAccessToken();
  return createApiClient({
    baseUrl: API_URL,
    getAccessToken: () => token,
  });
}
