# A.T.A. Architecture

## Product

A.T.A. (Awaaz. Tathya. Adhikar.) is a multilingual, voice-first Indian legal intelligence platform with three experiences:

1. **Citizen Legal Assistant** — conversational guidance with clarifications, sources, and next steps
2. **Student Learning Mentor** — interactive legal education and quizzes
3. **Professional Research Assistant** — statutes/judgments search, PDF analysis, research notes

## Stack

| Layer | Technology |
|---|---|
| Web | Next.js (App Router), TypeScript, Tailwind, shadcn/ui, Framer Motion |
| Mobile | React Native, Expo, Expo Router |
| Backend | FastAPI, Pydantic, SQLAlchemy, Alembic, LangGraph |
| Data | PostgreSQL + pgvector, Redis |
| AI | LiteLLM (provider abstraction), hybrid retrieval |
| Speech | Pluggable STT/TTS adapters (Web Speech, faster-whisper) |
| Infra | Docker Compose |

## Monorepo layout

```
apps/web/          Next.js web client
apps/mobile/       Expo mobile client
backend/app/       FastAPI application
packages/          shared-types, api-client, ui
infrastructure/    docker, scripts
docs/              architecture, api, setup
```

## Request flow (citizen)

```
Client → REST/WebSocket → Auth → Conversation service
  → LangGraph agent:
      LanguageDetect → Validate → Intent → Facts → Jurisdiction
      → Clarify (one question) → HybridRetrieve → Rerank
      → CitationVerify → AnswerGenerate → ResponseValidate
  → Persist messages → Stream tokens/events to client
```

## Legal retrieval principles

- Prefer India Code, e-Gazette, Supreme Court / High Courts, official LSA sources
- Hybrid: Postgres FTS (keyword) + pgvector (semantic)
- Never fabricate citations; communicate uncertainty when retrieval is empty
- Keep legal knowledge corpus separate from user conversation memory

## Security

- JWT access + refresh tokens, bcrypt passwords, RBAC
- Redis rate limiting, upload validation, audit logging
- User-controlled conversation/data deletion
- Voice recording consent flags
- Secrets via environment variables only

## Voice state machine

`IDLE → RECORDING → TRANSCRIBING → AWAITING_CONFIRMATION → PROCESSING → SPEAKING → IDLE`

Also: `ERROR`, `INTERRUPTED`. Text fallback always available.
