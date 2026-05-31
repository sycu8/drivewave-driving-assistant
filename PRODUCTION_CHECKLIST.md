# DriveWave Production Checklist

## Security
- [ ] Set `SESSION_SECRET` via `wrangler secret put SESSION_SECRET`
- [ ] Set `ALLOWED_ORIGINS` in production wrangler vars (no wildcard CORS)
- [ ] Set `DEMO_PREMIUM_UPGRADE=false` in production
- [ ] Enable Cloudflare Turnstile (`TURNSTILE_SECRET_KEY`, `TURNSTILE_SITE_KEY`)
- [ ] Enable Cloudflare WAF rules for `/api/auth/*`
- [ ] Restrict admin with Cloudflare Access on `/admin` and `/api/admin/*`
- [ ] Rotate demo user passwords; remove from README in production
- [ ] Run `npm audit` and resolve critical vulnerabilities
- [ ] Verify R2 media ACL (only published content + TTS cache)

## Privacy
- [ ] Publish final Privacy Policy and Terms
- [ ] Document data retention (listen events, analytics)
- [ ] Implement account deletion workflow
- [ ] Confirm no precise GPS storage

## Monitoring
- [ ] Enable Workers Analytics / Logpush
- [ ] Alert on `/api/readiness` failures
- [ ] Track AI failure rate, TTS failure rate, feed generation errors
- [ ] Dashboard for signup, session starts, premium conversions

## Launch
- [ ] Apply D1 migrations to production: `wrangler d1 migrations apply drivewave-db --remote`
- [ ] Seed topics/content (not demo passwords in prod)
- [ ] Smoke test: signup → onboarding → drive → player → skip/save
- [ ] Verify premium users receive no sponsored segments
- [ ] Verify rate limits on auth endpoints
- [ ] Load test feed generation

## Rollback
- [ ] Previous Worker version ID documented before deploy
- [ ] Rollback: `wrangler rollback` or redeploy prior git tag
- [ ] D1 migrations are forward-only; test on staging first

## Backup
- [ ] Export D1 periodically via `wrangler d1 export`
- [ ] R2 lifecycle rules for audio assets
- [ ] Document incident response contact

## Incident Response
1. Check `/api/health` and `/api/readiness`
2. Review Workers logs for error spikes
3. Disable AI/TTS via feature flag in `app_config` if cost spike
4. Roll back Worker if regression confirmed
