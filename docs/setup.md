# A.T.A. Setup

## Prerequisites

- Node.js 20+
- pnpm 9+
- Python 3.11+ (3.12 recommended; 3.14 works with current deps)
- Docker Desktop

## Quick start (recommended)

On some Windows hosts, Application Control policies block native Postgres driver DLLs.
Prefer running the API in Docker:

```bash
# 1. Configure
cp .env.example .env

# 2. Start Postgres, Redis, and API
docker compose -f infrastructure/docker/docker-compose.yml up -d --build

# 3. Frontend (new terminal)
pnpm install
pnpm --filter @ata/web dev
```

Open http://localhost:3000 — API docs at http://localhost:8000/docs

### Local Python backend (Linux/macOS or unrestricted Windows)

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d postgres redis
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

```bash
pnpm --filter @ata/mobile start
```

Point `EXPO_PUBLIC_API_URL` at your machine LAN IP when testing on a device.

## API keys

Without `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`, the backend uses `StubLLMProvider` so conversations still run with structured clarification and disclaimer responses. Add a real key for production-quality answers.

## Health checks

- API: `GET http://localhost:8000/health`
- Docs: `http://localhost:8000/docs`
