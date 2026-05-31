# DriveWave — AI Personal Radio cho tài xế Việt Nam

[![Production](https://img.shields.io/badge/demo-live-cyan)](https://drivewave.sycu-lee.workers.dev)
[![Cloudflare Workers](https://img.shields.io/badge/platform-Cloudflare%20Workers-f38020)](https://workers.cloudflare.com/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**DriveWave** là ứng dụng radio cá nhân hóa bằng AI, thiết kế cho người lái xe tại Việt Nam: briefing tin tức, thời tiết, giao thông, nhạc/nội dung theo tâm trạng, giọng đọc tiếng Việt hoặc English, và điều khiển bằng lệnh giọng khi đang lái.

- **Demo production:** https://drivewave.sycu-lee.workers.dev  
- **Repository:** https://github.com/sycu8/drivewave-driving-assistant

---

## Mục lục

- [Tính năng](#tính-năng)
- [Kiến trúc](#kiến-trúc)
- [Cấu trúc monorepo](#cấu-trúc-monorepo)
- [Yêu cầu](#yêu-cầu)
- [Cài đặt local](#cài-đặt-local)
- [Tài khoản demo](#tài-khoản-demo)
- [Biến môi trường](#biến-môi-trường)
- [API](#api)
- [Kiểm thử](#kiểm-thử)
- [Deploy Cloudflare](#deploy-cloudflare)
- [Giới hạn hiện tại](#giới-hạn-hiện-tại)
- [Roadmap](#roadmap)

---

## Tính năng

### Người dùng (B2C)

| Module | Mô tả |
|--------|--------|
| **Đăng ký / đăng nhập** | Email + mật khẩu (PBKDF2), cookie HttpOnly + Bearer token, sẵn sàng Turnstile |
| **Onboarding** | Loại tài xế, thành phố (GPS hoặc nhập tay), giọng VI/EN, chủ đề yêu thích |
| **Chuẩn bị lái** | Mood, thời gian nghe (Free 60 phút / Premium 120 phút), nhãn tuyến, tự định vị |
| **Player** | Phát segment intro / weather / traffic / content / sponsored; TTS trình duyệt hoặc AI |
| **Feed thông minh** | Xếp hạng theo chủ đề, mood, loại tài xế; loại trừ nội dung đã nghe trong phiên |
| **Kịch bản mới** | Hết playlist → tạo feed vòng 2+ (intro khác, bỏ lặp weather/traffic, xoay pool nội dung) |
| **Lệnh giọng** | `skip`, `lưu`, `tin tức`, `nhẹ hơn`, `thời tiết`, `kết thúc` |
| **Lịch sử** | Sự kiện nghe + nội dung đã lưu |
| **Premium** | Gói Free vs Premium (demo upgrade khi bật `DEMO_PREMIUM_UPGRADE`) |
| **Cài đặt** | City, giọng đọc, chủ đề; quyền riêng tư / điều khoản |

### Admin

- CRUD nội dung, publish, queue AI (tóm tắt + TTS)
- Chiến dịch sponsor, users, audit logs, analytics

### Nền tảng

- **Cloudflare Workers** (Hono) + **D1** + **KV** + **R2** + **Queues** + **Workers AI**
- Rate limiting, CORS, analytics events, audit log
- Provider abstraction: Workers AI → AI Gateway → mock

---

## Kiến trúc

```
┌─────────────────┐     ┌────────────────────────────────────────────┐
│  React SPA      │────▶│  Cloudflare Worker (Hono)                    │
│  web/dist       │     │  /api/*  → API routes                        │
└─────────────────┘     │  /*      → SPA (assets)                     │
                        └──────┬─────────┬──────────┬──────────────────┘
                               │         │          │
                          D1 (SQL)   KV (cache)  R2 (audio)
                               │         │          │
                          Queues ──▶ Workers AI / TTS pipeline
```

| Thành phần | Công nghệ |
|------------|-----------|
| Frontend | React 19, Vite 6, Tailwind 4, mobile-first |
| API | Cloudflare Workers, Hono |
| Database | D1 — users, profiles, sessions, feed, listen events, subscriptions |
| Object storage | R2 — audio TTS / content |
| Cache | KV — rate limit, weather/traffic cache, config |
| Hàng đợi | Queues — `ai_generation_jobs` (summarize, TTS) |
| AI | `@cloudflare/ai`, AI Gateway (tùy chọn), mock fallback |

---

## Cấu trúc monorepo

```
drivewave/
├── migrations/              # D1: 0001 initial, 0002 production, 0003 session_60min
├── seeds/                   # Topics, content, sponsor campaigns
├── packages/shared/         # TypeScript types dùng chung
├── worker/
│   ├── src/routes/api.ts    # REST API
│   ├── src/feed/engine.ts   # Pure functions: plan feed, rank, rotate pool
│   ├── src/ai/              # LLM, TTS, provider abstraction
│   ├── src/services/        # feed, session, auth, location, subscription...
│   └── tests/               # Vitest unit tests
├── web/                     # React SPA
├── scripts/                 # Seed users, Cloudflare provision/deploy
├── TEST_PLAN.md             # Kịch bản kiểm thử thủ công (~50 case)
├── PRODUCTION_CHECKLIST.md  # Checklist trước go-live
└── wrangler.jsonc           # Worker + bindings
```

---

## Yêu cầu

- **Node.js** ≥ 20  
- **npm** ≥ 10  
- Tài khoản **Cloudflare** + [Wrangler](https://developers.cloudflare.com/workers/wrangler/) 4  

---

## Cài đặt local

```bash
git clone https://github.com/sycu8/drivewave-driving-assistant.git
cd drivewave-driving-assistant
npm install
npm run build -w packages/shared
```

### Database local (D1)

```bash
npm run db:migrate -w worker
npm run db:seed -w worker
node scripts/seed-demo-users.mjs
```

### Chạy dev

```bash
npm run dev
```

| Service | URL |
|---------|-----|
| Web (Vite) | http://localhost:5173 |
| API (Wrangler) | http://localhost:8787 |

Sao chép `.env.example` → `worker/.dev.vars` (hoặc `.dev.vars` ở root theo cấu hình wrangler) cho secret local.

### Build & kiểm tra

```bash
npm run typecheck
npm test
npm run build
```

---

## Tài khoản demo

Dùng cho **local / staging** sau khi chạy seed:

| Email | Mật khẩu | Vai trò |
|-------|----------|---------|
| `taixe@gmail.com` | `12345678` | User (tài xế) |
| `admin@gmail.com` | `12345678` | Admin |

Production demo: https://drivewave.sycu-lee.workers.dev — cùng tài khoản nếu đã seed remote.

---

## Biến môi trường

| Biến | Nơi set | Mô tả |
|------|---------|--------|
| `ENVIRONMENT` | wrangler `vars` | `local` / `staging` / `production` |
| `ALLOWED_ORIGINS` | wrangler `vars` | CORS, phân tách bằng dấu phẩy |
| `MOCK_WEATHER_TRAFFIC` | wrangler `vars` | `true` = dữ liệu mẫu (ghi rõ trên UI) |
| `DEMO_PREMIUM_UPGRADE` | wrangler `vars` | `true` = bật nâng cấp Premium demo (**tắt trên prod**) |
| `SESSION_SECRET` | `wrangler secret` | Khuyến nghị production |
| `TURNSTILE_SECRET_KEY` | secret | Chống bot đăng ký/đăng nhập |
| `TURNSTILE_SITE_KEY` | wrangler `vars` | Public key Turnstile |
| `AI_GATEWAY_ID` / `AI_GATEWAY_TOKEN` | secret/var | AI Gateway fallback |

Chi tiết: [.env.example](.env.example)

---

## API

Base URL: `/api` (cùng origin với SPA trên Workers).

### Health

| Method | Path | Mô tả |
|--------|------|--------|
| GET | `/api/health` | `{ ok, environment, timestamp }` |
| GET | `/api/readiness` | Kiểm tra D1/KV |

### Auth & user

| Method | Path |
|--------|------|
| POST | `/api/auth/signup` |
| POST | `/api/auth/session` |
| DELETE | `/api/auth/session` |
| GET | `/api/me` |
| PUT | `/api/me/profile` |
| PUT | `/api/me/preferences` |
| GET | `/api/topics` |

### Drive & feed

| Method | Path |
|--------|------|
| POST | `/api/session/start` |
| POST | `/api/session/end` |
| GET | `/api/feed/current?sessionId=` |
| POST | `/api/feed/generate` — body: `{ sessionId, feedRound? }` |

### Listen & history

| Method | Path |
|--------|------|
| POST | `/api/listen-events` |
| POST | `/api/content/save` |
| POST | `/api/content/skip` — body có `eventType`: `skip` \| `complete` |
| GET | `/api/history` |

### Context & location

| Method | Path |
|--------|------|
| GET | `/api/weather-context?city=` |
| GET | `/api/traffic-context?city=&routeLabel=` |
| GET | `/api/location/reverse?lat=&lng=` |

### Khác

| Method | Path |
|--------|------|
| POST | `/api/voice-command` |
| POST | `/api/tts` |
| GET | `/api/media/*` |
| GET/POST | `/api/subscription/*` |
| POST | `/api/feedback` |
| `/api/admin/*` | Yêu cầu role admin |

Lỗi chuẩn: `{ "error": "...", "code": "...", "requestId": "..." }`

---

## Kiểm thử

### Tự động

```bash
npm test -w worker   # 15+ unit tests: feed, location, auth, validation
```

### Thủ công

Xem **[TEST_PLAN.md](TEST_PLAN.md)** — checklist đầy đủ theo module (auth, onboarding, GPS, player, feed mới, premium, admin).

### Smoke sau deploy

```bash
curl https://drivewave.sycu-lee.workers.dev/api/health
```

---

## Deploy Cloudflare

### 1. Build

```bash
npm run build -w packages/shared
npm run build -w web
```

### 2. Cấu hình `wrangler.jsonc`

Điền `database_id`, KV `id`, R2 bucket, queue — hoặc dùng:

```bash
npm run cf:provision   # tạo resources (một lần)
npm run cf:sync        # đồng bộ ID vào wrangler
```

### 3. Secrets (production)

```bash
npx wrangler secret put SESSION_SECRET
npx wrangler secret put TURNSTILE_SECRET_KEY
# Tùy chọn: AI_GATEWAY_TOKEN
```

### 4. Deploy Worker + assets

```bash
npx wrangler deploy --env=""
```

### 5. Migrations D1 (remote)

```bash
npx wrangler d1 migrations apply drivewave-db --remote
```

### 6. Seed (chỉ staging / demo)

```bash
node scripts/seed-demo-users.mjs --remote
```

Hoặc một lệnh (nếu đã cấu hình script):

```bash
npm run deploy
```

Xem thêm **[PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md)** trước khi go-live.

### Staging

```bash
npx wrangler deploy --env staging
npx wrangler d1 migrations apply drivewave-db --remote --env staging
```

---

## Giới hạn hiện tại

- Thời tiết / giao thông: mock trừ khi tích hợp API thật + KV cache  
- Thanh toán Premium: webhook MoMo/VNPay/Stripe chưa triển khai  
- Chưa có xác minh email / quên mật khẩu  
- Personalization Vectorize chưa có  
- Admin: nên thêm **Cloudflare Access** trên production  
- E2E Playwright: planned  

---

## Roadmap

1. Payment webhooks → `/api/subscription/webhook`  
2. Weather / traffic API thật  
3. Cloudflare Access cho `/admin`  
4. Vectorize + embedding cho gợi ý nội dung  
5. CI (GitHub Actions): typecheck, test, deploy  

---

## Analytics

Sự kiện lưu trong `analytics_events`, ví dụ: `user_signed_up`, `drive_session_started`, `feed_generated`, `content_played`, `content_skipped`, `content_completed`, `content_saved`, `voice_command_used`, `ad_impression`, `premium_activated`, `session_completed`.

---

## Đóng góp

1. Fork repository  
2. Tạo branch: `git checkout -b feature/ten-tinh-nang`  
3. Commit + push, mở Pull Request  
4. Đảm bảo `npm run typecheck` và `npm test` pass  

---

## License

MIT — xem file [LICENSE](LICENSE) (nếu có) hoặc thêm theo nhu cầu dự án.

---

<p align="center">
  <strong>DriveWave</strong> — Radio AI cho hành trình của bạn.<br>
  Made with ☁️ Cloudflare Workers
</p>
