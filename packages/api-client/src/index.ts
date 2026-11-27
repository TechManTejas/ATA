import type {
  Conversation,
  ConversationDetail,
  ConversationMode,
  Message,
  TokenResponse,
  User,
} from "@ata/shared-types";

export type ApiClientOptions = {
  baseUrl: string;
  getAccessToken?: () => string | null;
  onUnauthorized?: () => void;
};

export class AtaApiClient {
  constructor(private opts: ApiClientOptions) {}

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (!headers.has("Content-Type") && init.body) {
      headers.set("Content-Type", "application/json");
    }
    const token = this.opts.getAccessToken?.();
    if (token) headers.set("Authorization", `Bearer ${token}`);

    const res = await fetch(`${this.opts.baseUrl}${path}`, { ...init, headers });
    if (res.status === 401) this.opts.onUnauthorized?.();
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || "Request failed");
    }
    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
  }

  health() {
    return this.request<{ status: string; llm_provider_configured: boolean }>("/health");
  }

  languages() {
    return this.request<Array<{ code: string; name: string; native: string }>>("/languages");
  }

  register(body: {
    email: string;
    password: string;
    full_name: string;
    preferred_language?: string;
    privacy_notice_accepted?: boolean;
  }) {
    return this.request<TokenResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  login(body: { email: string; password: string }) {
    return this.request<TokenResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  me() {
    return this.request<User>("/api/auth/me");
  }

  updateMe(body: Partial<User> & { preferred_language?: string; onboarding_completed?: boolean; voice_consent?: boolean }) {
    return this.request<User>("/api/auth/me", { method: "PATCH", body: JSON.stringify(body) });
  }

  listConversations(mode?: ConversationMode) {
    const q = mode ? `?mode=${mode}` : "";
    return this.request<{ items: Conversation[]; total: number }>(`/api/conversations${q}`);
  }

  createConversation(mode: ConversationMode, language?: string, title?: string) {
    return this.request<Conversation>("/api/conversations", {
      method: "POST",
      body: JSON.stringify({ mode, language, title }),
    });
  }

  getConversation(id: string) {
    return this.request<ConversationDetail>(`/api/conversations/${id}`);
  }

  deleteConversation(id: string) {
    return this.request<void>(`/api/conversations/${id}`, { method: "DELETE" });
  }

  sendMessage(conversationId: string, content: string, language?: string) {
    return this.request<Message>(`/api/conversations/${conversationId}/messages`, {
      method: "POST",
      body: JSON.stringify({ content, language }),
    });
  }

  searchLegal(query: string, jurisdiction?: string) {
    return this.request<{ hits: unknown[]; uncertainty?: string }>("/api/legal/search", {
      method: "POST",
      body: JSON.stringify({ query, jurisdiction }),
    });
  }

  learningProgress() {
    return this.request<unknown[]>("/api/learning/progress");
  }

  createQuiz(topic: string, level = "beginner", count = 5) {
    return this.request<{ questions: unknown[]; study_tip?: string }>("/api/learning/quiz", {
      method: "POST",
      body: JSON.stringify({ topic, level, count }),
    });
  }

  submitQuiz(body: { topic: string; questions: unknown[]; answers: unknown[]; level?: string }) {
    return this.request<{ score: number; total: number }>("/api/learning/quiz/submit", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  listResearchNotes() {
    return this.request<unknown[]>("/api/research/notes");
  }

  createResearchNote(body: { title: string; content?: string; citations?: unknown[]; ai_analysis?: string; source_material?: unknown[] }) {
    return this.request<unknown>("/api/research/notes", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  createVoiceSession(body: { conversation_id?: string; language?: string; consent_given: boolean }) {
    return this.request<unknown>("/api/voice/sessions", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  voiceTransition(sessionId: string, event: string, transcript?: string) {
    return this.request<unknown>(`/api/voice/sessions/${sessionId}/transition`, {
      method: "POST",
      body: JSON.stringify({ event, transcript }),
    });
  }

  confirmVoice(sessionId: string, confirmed_transcript: string) {
    return this.request<unknown>(`/api/voice/sessions/${sessionId}/confirm`, {
      method: "POST",
      body: JSON.stringify({ confirmed_transcript }),
    });
  }
}

export function createApiClient(opts: ApiClientOptions) {
  return new AtaApiClient(opts);
}
