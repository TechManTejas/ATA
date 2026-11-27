# A.T.A. Setup

## Prerequisites

- Docker Desktop (recommended — one command for web + API)
- Optional for local frontend hot-reload: Node.js 20+, pnpm 9+
- Optional for local Python API: Python 3.12+

## Quick start (one command)

```bash
cp .env.example .env
# Add GEMINI_API_KEY (or other LLM keys) to .env for real answers

docker compose up --build
```

This starts **Postgres + Redis + API + Web**.

| Service | URL |
|---------|-----|
| Web app | http://localhost:3000 |
| API docs | http://localhost:8000/docs |
| Health | http://localhost:8000/health |

Stop with `Ctrl+C`, or run detached with `docker compose up --build -d`.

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

## API keys

Without `GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`, the backend uses `StubLLMProvider` so conversations still run with structured clarification and disclaimer responses. Add a real key for production-quality answers.

## Health checks

- API: `GET http://localhost:8000/health`
- Docs: `http://localhost:8000/docs`
