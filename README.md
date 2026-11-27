# A.T.A. — Awaaz. Tathya. Adhikar.

**Your Voice. Your Knowledge. Your Rights.**

Multilingual, voice-first Indian legal intelligence platform.

## Stack

- Web: Next.js · Tailwind · Framer Motion
- Mobile: Expo · React Native
- Backend: FastAPI · LangGraph · LiteLLM
- Data: PostgreSQL + pgvector · Redis

## Quick start

See [docs/setup.md](docs/setup.md).

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d postgres redis
cd backend && python -m venv .venv && .venv\Scripts\activate
pip install -r requirements.txt
alembic upgrade head
python -m app.scripts.seed
uvicorn app.main:app --reload --port 8000

# new terminal
pnpm install
pnpm --filter @ata/web dev
```

Track progress in [BUILD_STATUS.md](BUILD_STATUS.md).
