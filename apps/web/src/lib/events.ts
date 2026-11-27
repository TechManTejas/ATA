/** Lightweight cross-component signal so the sidebar refreshes after a chat changes. */
export const CONVERSATIONS_CHANGED = "ata:conversations-changed";

export function notifyConversationsChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CONVERSATIONS_CHANGED));
}

const AUTOSPEAK_KEY = "ata_autospeak";

export function getAutoSpeak(): boolean {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(AUTOSPEAK_KEY) !== "0";
}

export function setAutoSpeakPref(on: boolean) {
  localStorage.setItem(AUTOSPEAK_KEY, on ? "1" : "0");
}
