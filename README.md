# DriveWave

AI-powered personal radio for Vietnamese drivers — Cloudflare-first MVP.

## Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 19 + Vite + Tailwind CSS 4 (mobile-first) |
| API | Cloudflare Workers + Hono |
| Database | Cloudflare D1 (SQLite) |
| Object storage | R2 (`AUDIO_BUCKET`) — ready for TTS/audio |
| Cache / config | KV (`CONFIG_KV`) — weather/traffic mock cache |
| Async jobs | Queues (`CONTENT_QUEUE`) — summarization pipeline |
| AI | Workers AI with mock fallback |
| Deploy | Wrangler (Worker + static assets from `web/dist`) |

## Prerequisites

- Node.js 20+
- npm 10+
- [Wrangler](https://developers.cloudflare.com/workers/wrangler/) v4 (`npm i -g wrangler` or use project devDependency)

## Quick start (local)

```bash
# Install dependencies
npm install

# Build shared types package
npm run build -w packages/shared

# Apply D1 migrations + seed topics/content + demo users
npm run db:setup -w worker

# Run API (port 8787) and web (port 5173) together
npm run dev
```

Open **http://localhost:5173**

### Demo accounts

| Email | Password | Role |
|-------|----------|------|
| `driver@drivewave.local` | `driver123` | User |
| `admin@drivewave.local` | `admin123` | Admin (content console at `/admin`) |

## Project structure

```
drivewave/
├── migrations/          # D1 SQL migrations
├── seeds/               # Topics + sample content
├── scripts/             # Demo user seeder
├── worker/              # Cloudflare Worker API
├── web/                 # React frontend
├── packages/shared/     # Shared TypeScript types
└── wrangler.jsonc       # Bindings (D1, KV, R2, Queue, AI, Vectorize)
```

## API routes

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/signup` | Register |
| POST | `/api/auth/session` | Login |
| DELETE | `/api/auth/session` | Logout |
| GET | `/api/me` | Current user + profile + entitlements |
| PUT | `/api/me/profile` | Update profile |
| GET | `/api/topics` | Active topics |
| PUT | `/api/me/preferences` | Topic weights |
| POST | `/api/session/start` | Start drive session + generate feed |
| GET | `/api/feed/current?sessionId=` | Current feed |
| POST | `/api/feed/generate` | Regenerate feed |
| POST | `/api/listen-events` | Analytics events |
| POST | `/api/content/save` / `skip` | Save / skip |
| GET | `/api/history` | History + saved |
| GET | `/api/weather-context` | Weather (mock labeled) |
| GET | `/api/traffic-context` | Traffic (mock labeled) |
| POST | `/api/voice-command` | Voice command handler |
| Admin | `/api/admin/content`, `/api/admin/campaigns` | Content console |

## Feed generation (v1)

Deterministic ranking before heavy AI:

1. Load user topic preferences, mood, city/route, duration
2. Rank published content by topic weight, mood, driver type, freshness
3. Prepend intro + **mock** weather/traffic segments (clearly labeled)
4. Insert sponsored slot if Free tier and campaign eligible
5. Fit to requested duration
6. Store `feed_items` with `reason` per item

## Tests

```bash
npm test
```

Covers content ranking and voice-command rule matching.

## Deploy to Cloudflare (100% CF stack)

**Live:** https://drivewave.sycu-lee.workers.dev

Architecture: one **Worker** serves `/api/*` + SPA **Assets**; data on **D1**, **KV**, **R2**, jobs on **Queues**, AI on **Workers AI**.

```bash
# 1) Provision D1, KV, R2, Queue (once per account)
npm run cf:provision

# 2) Patch wrangler.jsonc with resource IDs
npm run cf:sync

# 3) Build + deploy + migrate + seed
npm run deploy:production
```

Or step by step:

```bash
npm run build -w packages/shared && npm run build -w web
npx wrangler deploy --env=""
npx wrangler d1 migrations apply drivewave-db --remote
npx wrangler d1 execute drivewave-db --remote --file=seeds/seed.sql
node scripts/seed-demo-users.mjs --remote
```

**Local dev** uses simulated bindings: `wrangler dev --env dev` (see `worker` dev script).

## Environment bindings

See `wrangler.jsonc`:

- `DB` — D1
- `AUDIO_BUCKET` — R2
- `CONFIG_KV` — KV
- `CONTENT_QUEUE` — Queue
- `AI` — Workers AI
- `VECTORIZE_INDEX` — Vectorize (optional personalization)

## TODO (post-MVP)

- [ ] Real weather API (OpenWeatherMap, etc.)
- [ ] Real traffic API (Google, HERE, local providers)
- [ ] Production auth (OAuth, magic link, Turnstile on signup)
- [ ] TTS + audio upload to R2
- [ ] Payment integration (MoMo, VNPay, stores)
- [ ] Cloudflare Access for admin console
- [ ] Vectorize embeddings for semantic retrieval
- [ ] Workflows for multi-step content processing
- [ ] Web Speech API / native hands-free UX

## Safety notes

- UI uses large tap targets and minimal copy while driving
- Weather/traffic responses include `isMock: true` and provider label
- No fake logos, partnerships, or revenue claims in the product UI

## License

Proprietary — early-stage MVP.
