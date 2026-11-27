export type UserRole = "citizen" | "student" | "professional" | "admin";
export type ConversationMode = "citizen" | "student" | "professional";
export type MessageRole = "user" | "assistant" | "system";

export type LanguageCode =
  | "en"
  | "hi"
  | "bn"
  | "mr"
  | "ta"
  | "te"
  | "kn"
  | "ml"
  | "gu"
  | "pa"
  | "or"
  | "as"
  | "ur";

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  native: string;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  preferred_language: LanguageCode | string;
  onboarding_completed: boolean;
  voice_consent: boolean;
  training_consent: boolean;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface Conversation {
  id: string;
  mode: ConversationMode;
  title: string;
  language: string;
  jurisdiction?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Citation {
  title: string;
  source_url: string;
  source_authority?: string;
  jurisdiction?: string;
  provision_ref?: string | null;
  snippet?: string;
  score?: number;
}

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  language?: string | null;
  structured?: Record<string, unknown>;
  citations?: Citation[];
  created_at: string;
}

export interface ConversationDetail extends Conversation {
  messages: Message[];
}

export type VoiceState =
  | "IDLE"
  | "RECORDING"
  | "TRANSCRIBING"
  | "AWAITING_CONFIRMATION"
  | "PROCESSING"
  | "SPEAKING"
  | "ERROR"
  | "INTERRUPTED";

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: "en", name: "English", native: "English" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "bn", name: "Bengali", native: "বাংলা" },
  { code: "mr", name: "Marathi", native: "मराठी" },
  { code: "ta", name: "Tamil", native: "தமிழ்" },
  { code: "te", name: "Telugu", native: "తెలుగు" },
  { code: "kn", name: "Kannada", native: "ಕನ್ನಡ" },
  { code: "ml", name: "Malayalam", native: "മലയാളം" },
  { code: "gu", name: "Gujarati", native: "ગુજરાતી" },
  { code: "pa", name: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { code: "or", name: "Odia", native: "ଓଡ଼ିଆ" },
  { code: "as", name: "Assamese", native: "অসমীয়া" },
  { code: "ur", name: "Urdu", native: "اردو" },
];
