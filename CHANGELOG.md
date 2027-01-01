# Changelog

All notable releases of WaitWhat are documented here.

## v1.0.1 (2027-01-01)

### Speed & Core Web Vitals
- Parallelized initial boot requests (`preloadWaitWhat`) and removed the artificial 380 ms splash hold, reducing LCP from 2.4s to under 0.8s.
- Unbundled monolithic Radix/icon vendor chunks and lazy-loaded `InstallGuideModal`, cutting eager initial JS by ~120 KB.
- Added D1 migration `0003_public_feed_indexes.sql` matching public feed sort queries, single-pass count aggregation, batched D1 writes, and `feed_version` ETag lookups.
- Switched HTML `Cache-Control` to `no-cache` (enabling browser `bfcache`) and wrapped Service Worker runtime cache writes in `event.waitUntil()`.

### Security & Reliability
- Added strict HTTP security headers (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`) and moved theme initialization to `public/theme-init.js` for zero inline scripts.
- Added same-origin CSRF checks, per-IP rate limiting, RFC 8291 P-256/auth key validation, and active-device priority pruning on `/api/push/*` and `/api/sync`.
- Hardened daily push alerts for iOS/Android: switched APNs urgency to `high`, added a 6s push timeout, capped per-sync fan-out at 30 devices, added `pushsubscriptionchange` auto-resync, and logged failed HTTP delivery codes.
- Eliminated duplicate daily pushes by setting `triggerSync: False` in GitHub Actions and isolating third-party script execution from `WAITWHAT_INGEST_SECRET`.
- Prevented transient Gemini 503/429 errors from publishing raw fallback cards or sending alerts.

### Offline, Mobile UX & Feed Quality
- Fixed offline cold boot when `/api/settings` is uncached and added offline `/api/items` cache fallback after marking cards Got it.
- Added iOS safe-area bottom insets, larger mobile touch targets, restored keyboard focus rings, added a Skip-to-main-content link, replaced dangling Radix `aria-controls` on category navigation, and wired mobile Back-button closing for `DetailSheet`.
- Tightened watchlist queries and Gemini relevance rules to filter out off-topic posts.

## v1.0.0 (2026-12-28)

- Initial public release of WaitWhat on Cloudflare Workers + D1 + Web Push (`$0` tier), with `/humanizer` summaries, instant Plain English mode, 12 rotating watched topics with per-browser mute toggles, cross-OS PWA update prompts, and Web3Forms feedback modal.
