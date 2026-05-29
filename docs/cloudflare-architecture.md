# DriveWave — 100% Cloudflare Architecture

## Target topology (single production deploy)

```
                    ┌─────────────────────────────────────┐
                    │   Cloudflare Edge (Workers)         │
                    │   drivewave (one Worker script)     │
                    ├─────────────────────────────────────┤
  Browser ─────────►│  /api/*     → Hono API routes       │
                    │  /*         → Workers Assets (SPA)  │
                    └──────────┬──────────────────────────┘
                               │
         ┌─────────────────────┼─────────────────────┐
         ▼                     ▼                     ▼
    ┌─────────┐          ┌──────────┐         ┌───────────┐
    │   D1    │          │    KV    │         │    R2     │
    │  users  │          │  config  │         │   audio   │
    │ content │          │  cache   │         │  media    │
    └─────────┘          └──────────┘         └───────────┘
         │                     │
         ▼                     ▼
    ┌─────────┐          ┌──────────┐
    │ Queues  │─────────►│ Workers  │
    │ content │  consumer │    AI    │
    └─────────┘          └──────────┘
```

## Services map (rethink)

| Concern | Cloudflare product | Notes |
|---------|-------------------|--------|
| Hosting (web + API) | **Workers** + **Workers Assets** | Same origin `/api`, no separate Node server |
| Database | **D1** | SQLite at edge, migrations via wrangler |
| Sessions/config/cache | **KV** | Weather/traffic mock cache, feature flags |
| Audio files | **R2** | TTS output (TODO pipeline) |
| Async jobs | **Queues** | Summarization worker consumer |
| LLM / summarize | **Workers AI** | No external OpenAI in MVP |
| Bot protection | **Turnstile** | TODO: signup forms |
| Admin gate | **Access** or role in D1 | MVP: `users.role = admin` |
| CDN / TLS / WAF | Included with Workers | — |

**Deferred (still Cloudflare, post-MVP):**

- **Vectorize** — semantic feed ranking (optional binding, off by default)
- **Workflows** — multi-step content pipeline
- **Analytics Engine** — listen-event aggregates
- **AI Gateway** — route external models if needed later

**Removed from scope:** non-Cloudflare hosting, Postgres, S3, external auth providers (until integrated via Gateway).

## Repo module plan

```
drivewave/
├── wrangler.jsonc              # Single deploy config (production default)
├── migrations/                 # D1
├── seeds/
├── scripts/cloudflare/
│   ├── provision.mjs           # Create D1, KV, R2, Queue (idempotent)
│   ├── deploy.mjs              # build → deploy → migrate → seed
│   └── bindings.example.json   # Written by provision (gitignored)
├── worker/src/
│   ├── index.ts                # API first, then SPA assets
│   ├── routes/api.ts
│   ├── services/               # D1-backed domain logic
│   ├── ai/adapter.ts           # Workers AI + mock fallback
│   └── env.ts
├── web/                        # Vite SPA → web/dist → Workers Assets
└── packages/shared/
```

## Deploy sequence

1. `node scripts/cloudflare/provision.mjs` — create remote resources
2. `npm run build` — shared + web
3. `wrangler deploy` — Worker + assets
4. `wrangler d1 migrations apply` (remote)
5. `wrangler d1 execute` seed + demo users (remote)

## Environments

| Env | Worker name | Purpose |
|-----|-------------|---------|
| `production` | `drivewave` | Live |
| `staging` | `drivewave-staging` | Pre-prod (optional) |

Local dev unchanged: `npm run dev` (Vite proxy + wrangler dev).
