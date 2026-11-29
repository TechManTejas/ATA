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
