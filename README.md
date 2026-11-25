# Elysia · 爱莉希雅 Fan Site

A single-page fan site dedicated to **Elysia**, the "Flame-Chaser" from *Honkai Impact 3rd*, featuring a pink-themed visual design, scroll animations, SEO optimizations, and an AI chat widget powered by an AstrBot-compatible backend.

## Features

- **Content sections** — Profile, Story, Quotes, the Thirteen Flame-Chasers relationship map, and "They Say".
- **AI chat widget** — floating panel with streaming replies, typing indicator, per-session history (localStorage), and media (image / voice / video / file) attachment rendering.
- **Multi-bubble messages** — assistant replies are split per line, and each media attachment gets its own bubble.
- **Signed API requests** — all backend calls are signed with HMAC-SHA256 (`x-timestamp` / `x-signature`).
- **SEO** — structured data (JSON-LD), static `<noscript>` content injected at build time, and an automatically refreshed sitemap `lastmod`.

## Tech Stack

- React 19 + TypeScript
- Vite 8
- Plain CSS (no UI framework)

## Getting Started

```bash
# install dependencies
npm install

# create your local env file
cp .env.example .env

# start the dev server
npm run dev
```

## Environment Variables

| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Backend API base URL. Leave empty to use the same origin (proxied). |
| `VITE_API_SECRET` | Shared secret used to sign API requests (HMAC-SHA256). |
| `VITE_CHARACTER_ID` | Character identifier configured on the backend. |

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server. |
| `npm run build` | Type-check and build for production into `dist/`. |
| `npm run preview` | Preview the production build locally. |
| `npm run lint` | Run ESLint. |

## Project Structure

```
src/
├── App.tsx                    # Main page: hero, sections, animations
├── ChatWidget.tsx             # Floating chat panel & session management
├── components/
│   └── MessageContent.tsx     # Message/segment rendering (text, media, bubbles)
├── lib/
│   ├── crypto.ts              # Signed API client (sessions, messages, chat stream)
│   └── media.ts               # Attachment & bubble parsing utilities
public/
└── rolemap/                   # Standalone character map page + avatar assets
```

## Chat Backend API

The widget expects an AstrBot-compatible service exposing:

- `POST /api/v1/sessions` — create a session
- `GET  /api/v1/messages?sessionId=...` — load session history
- `POST /api/v1/chat` — streaming chat (plain text chunks)
- `POST /api/v1/chat/complete` — non-streaming fallback

Attachment URLs are rewritten to `/api/astrbot/attachment/<id>` and proxied by the backend.

## Deployment

Run `npm run build` and serve the generated `dist/` directory. During the build, the sitemap `lastmod` date is updated automatically.
