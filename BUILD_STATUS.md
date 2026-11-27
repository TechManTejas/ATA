# A.T.A. Build Status

**Awaaz. Tathya. Adhikar.** — Your Voice. Your Knowledge. Your Rights.

Last updated: 2026-11-27

## Completed features

### Phase 1 — Foundation
- Monorepo (pnpm workspaces + Turborepo): `apps/web`, `apps/mobile`, `backend`, `packages/*`
- Docker Compose: Postgres+pgvector, Redis, FastAPI
- Design system (warm neutrals, navy/indigo, Fraunces + Source Sans 3)
- Auth (JWT register/login/refresh/me/delete), onboarding, language selection
- Desktop sidebar + mobile bottom nav, dashboard with 3 experience cards

### Phase 2 — Functional web + AI
- Persistent conversations + message storage
- Citizen assistant UI with clarification labels, citation cards, disclaimers
- LiteLLM provider + StubLLMProvider fallback when keys unset
- Streaming WebSocket endpoint (`/ws/conversations/{id}`)

### Phase 3 — Legal intelligence
- Seeded authoritative source metadata (India Code, SCI, e-Gazette)
- Hybrid keyword + semantic retrieval (pgvector + stub embeddings)
- Citizen LangGraph-style pipeline: language → intent → facts → jurisdiction → clarify → retrieve → answer
- No fabricated citations; uncertainty messaging when empty

### Phase 4 — Voice
- Voice state machine (IDLE→…→SPEAKING + ERROR/INTERRUPTED)
- Browser Web Speech STT path with transcript confirmation
- Text fallback always available
- Server STT/TTS adapter interfaces (`faster_whisper`, OpenAI TTS) — configured via env

### Phase 5 — Student + Professional
- Learning mentor chat + quiz generation/submit + progress tracking
- Research workspace: legal search, PDF upload/analysis, research notes
- Clear source vs AI analysis labelling

### Phase 6 — Mobile
- Expo Router app with auth, tabs, and chat screens wired to shared API client

### Phase 7 — Hardening
- Pytest for voice machine + citizen pipeline (8 passed)
- Setup/architecture/API docs
- Rate limiting, audit logs, account deletion, upload validation
- `.env.example` for all secrets

## Currently implementing

- None — voice-first redesign shipped

## Pending features / known limitations

- Host Windows Application Control blocked native `asyncpg`/`psycopg` DLLs — **run API via Docker** on this machine
- Stub embeddings (deterministic) until a real embedding provider key is configured
- Legal corpus is seeded metadata/overviews only — expand ingestion for full statute text
- Wispr Flow not integrated (no verified public API/SDK)
- Langfuse/Sentry/OTel wired as optional env-driven no-ops until keys are set
- Web TTS uses browser SpeechSynthesis by default; Piper neural TTS when `SPEECH_TTS_PROVIDER=piper`
- Mobile Talk uses Expo Speech for spoken answers; OS keyboard mic for STT (device-dependent)
- Full e2e Playwright suite not yet added
- Separate Citizen/Learn/Research UIs removed in favor of single Talk experience

## Tests passed / failed

| Suite | Result |
|---|---|
| `backend/tests` (voice + citizen pipeline) | **8 passed** |
| API smoke (register/login/conversation/citations/search) | **passed** |
| Web UI login → dashboard → citizen clarification | **passed** (manual browser) |

## Required external API keys

| Variable | Purpose | Required for MVP? |
|---|---|---|
| `JWT_SECRET` | Auth signing | Yes in production (Docker sets a dev default) |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | Real LLM via LiteLLM | No — StubLLM works without |
| `SPEECH_STT_PROVIDER=faster_whisper` + deps | Server STT | No — browser Web Speech used |
| `SPEECH_TTS_PROVIDER=openai` | Server TTS | No — browser speechSynthesis |
| `LANGFUSE_*`, `SENTRY_DSN` | Observability | Optional |

## Next implementation tasks

1. Expand legal corpus ingestion from India Code bulk exports
2. Add Playwright smoke tests for web journeys
3. Wire real embedding model when API key available
4. Harden mobile voice with expo-av recording + confirm transcript flow
5. Production compose + reverse proxy TLS notes
