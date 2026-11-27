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
cp .env.example .env   # add GEMINI_API_KEY for live answers
docker compose up --build
```

Opens **web** at http://localhost:3000 and **API** at http://localhost:8000/docs  
(Postgres + Redis + API + Web — mobile is separate.)

Track progress in [BUILD_STATUS.md](BUILD_STATUS.md).
