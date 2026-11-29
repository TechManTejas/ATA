# A.T.A. Setup

## Prerequisites

- Docker Desktop (recommended — one command for web + API)
- Optional for local frontend hot-reload: Node.js 20+, pnpm 9+
- Optional for local Python API: Python 3.12+

## Quick start (one command)

**Working API keys are not required.** The stack starts without a `.env` file.

```bash
docker compose up --build
```

This starts **Postgres + Redis + API + Web**.

| Service | URL |
|---------|-----|
| Web app | http://localhost:3000 |
| API docs | http://localhost:8000/docs |
| Health | http://localhost:8000/health |

Stop with `Ctrl+C`, or run detached with `docker compose up --build -d`.

### Optional env file

```bash
cp .env.example .env
# Optionally add GEMINI_API_KEY (or OPENAI_API_KEY / ANTHROPIC_API_KEY) for live LLM answers
```

`.env.example` lists every variable with placeholders. Never commit real keys (`.env` is gitignored).

Without keys:

- UI banner: *API key is not there — add an API key to move forward*
- AI features show **key not set** and use `StubLLMProvider`
- Auth, Cases vault, Talk shell, and health still work

## Frontend hot-reload (optional)

Keep Docker for Postgres / Redis / API, run Next.js on the host:

```bash
docker compose up --build -d postgres redis api
pnpm install
pnpm --filter @ata/web dev
```

## Local Python backend (Linux/macOS or unrestricted Windows)

```bash
docker compose up -d postgres redis
cd backend
python3.12 -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
python -m app.scripts.seed
uvicorn app.main:app --reload --port 8000
```

## Mobile

Not included in Docker. Run separately:

```bash
pnpm --filter @ata/mobile start
```

Point `EXPO_PUBLIC_API_URL` at your machine LAN IP when testing on a device.

## Health checks

- API: `GET http://localhost:8000/health` — includes `llm_provider_configured` and `llm_message`
- Docs: `http://localhost:8000/docs`

## Vercel deployment

The root `vercel.json` builds the Next.js web and FastAPI backend as Vercel
services. Its top-level rewrites send `/api/*`, `/health`, `/languages`,
`/trust`, `/ws/*`, and API documentation routes to FastAPI; remaining paths go
to Next.js. The web service's `BACKEND_URL` is injected by its service binding.
Do not set `BACKEND_URL` or a localhost `NEXT_PUBLIC_API_URL` manually in Vercel.

Vercel cannot connect to the Postgres or Redis containers running on your PC.
Create managed PostgreSQL with the `vector` extension and a managed Redis
instance, then add these environment variables to the Vercel project for the
backend service:

- `DATABASE_URL`: SQLAlchemy async URL, e.g. `postgresql+asyncpg://...`
- `DATABASE_URL_SYNC`: SQLAlchemy sync URL, e.g. `postgresql+psycopg://...`
- `REDIS_URL`: managed Redis URL (use `rediss://` when the provider requires TLS)
- `ENVIRONMENT=production`
- `JWT_SECRET`: a unique, long random value
- `ATA_DATA_ENCRYPTION_KEY`: a production encryption key/passphrase
- `GEMINI_API_KEY`: optional, for Gemini-powered answers

Do not use the example `.env` localhost URLs for Vercel. After adding the
database URLs, run `alembic upgrade head` against the managed database once;
this creates the tables and the pgvector extension used by the app. Keep the
database credentials out of source control and chat.
