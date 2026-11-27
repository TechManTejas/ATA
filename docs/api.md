# A.T.A. API

Base URL: `http://localhost:8000`

## Meta

- `GET /health`
- `GET /languages`

## Auth

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `GET /api/auth/me`
- `PATCH /api/auth/me`
- `DELETE /api/auth/me`

## Conversations

- `GET /api/conversations`
- `POST /api/conversations`
- `GET /api/conversations/{id}`
- `DELETE /api/conversations/{id}`
- `POST /api/conversations/{id}/messages`
- `WS /ws/conversations/{id}?token=...`

## Legal

- `POST /api/legal/search`

## Learning

- `GET /api/learning/progress`
- `POST /api/learning/quiz`
- `POST /api/learning/quiz/submit`

## Research

- `GET /api/research/notes`
- `POST /api/research/notes`
- `POST /api/research/upload`
- `GET /api/research/uploads`

## Voice

- `POST /api/voice/sessions`
- `GET /api/voice/sessions/{id}`
- `POST /api/voice/sessions/{id}/transition`
- `POST /api/voice/sessions/{id}/confirm`

Interactive docs: `/docs`
