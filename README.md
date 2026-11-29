# A.T.A. — Awaaz. Tathya. Adhikar.

**Your Voice. Your Knowledge. Your Rights.**

Multilingual, voice-first Indian legal intelligence platform.

## Stack

- Web: Next.js · Tailwind · Framer Motion
- Mobile: Expo · React Native
- Backend: FastAPI · LangGraph · LiteLLM
- Data: PostgreSQL + pgvector · Redis

## Quick start (hackathon / judges)

**No working API keys are required.** Do not commit real keys.

```bash
docker compose up --build
```

That starts even **without** a `.env` file. Open:

| Service | URL |
|---------|-----|
| Web (main screen) | http://localhost:3000 |
| API docs | http://localhost:8000/docs |
| Health | http://localhost:8000/health |

- Without AI keys the UI shows a top banner: *API key is not there — add an API key to move forward*
- Features that need a model respond with **key not set** (StubLLM still keeps Talk / Cases usable)
- Optional: copy [`.env.example`](.env.example) → `.env` and set `GEMINI_API_KEY` (or OpenAI / Anthropic) for live answers

```bash
cp .env.example .env   # optional — placeholders only; never commit real keys
```

See [docs/setup.md](docs/setup.md) for local hot-reload and mobile. Progress: [BUILD_STATUS.md](BUILD_STATUS.md).

## Vercel (multi-service)

Root [`vercel.json`](vercel.json) deploys **web** (Next.js) + **backend** (FastAPI) as one project. Public routes send `/api`, `/health`, `/languages`, `/trust`, `/ws`, and API docs to the backend; other paths go to the web service. The web service binds `BACKEND_URL` for server-side calls, and the browser uses same-origin paths. Leave `NEXT_PUBLIC_API_URL` unset in Vercel. Vercel does not deploy the local Docker Postgres or Redis containers; configure managed PostgreSQL with pgvector and Redis for the backend service. See [docs/setup.md](docs/setup.md#vercel-deployment).
