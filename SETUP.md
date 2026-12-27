# WaitWhat Setup & Deployment Guide

Everything you need to run **WaitWhat** locally on Windows, deploy it for $0 on Cloudflare Workers + D1, enable push notifications on Windows/Android/iPhone, and hook up `mvanhorn/last30days-skill`.

---

## 1. Local Development (Windows)

### Prerequisites
- Node.js 22+
- A free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) (optional to test the UI, required for full `/humanizer` AI synthesis)

### Steps
1. Install dependencies:
   ```powershell
   npm install
   ```
2. Generate local icons and `.dev.vars` (if `.dev.vars` does not exist yet):
   ```powershell
   npm run generate:icons
   node scripts/generate-vapid.mjs --write-dev-vars
   ```
3. Open `.dev.vars` and set your personal PIN and free Gemini key:
   ```env
   APP_PIN=1234
   GEMINI_API_KEY=your-free-gemini-key
   ```
4. Apply the local Cloudflare D1 SQLite migration:
   ```powershell
   npm run db:migrate:local
   ```
5. Start the local server (built React PWA + Worker + local D1 on `http://localhost:8787`):
   ```powershell
   npm run dev
   ```
   Open `http://localhost:8787` in Chrome or Edge and enter your PIN (default `1234`).

*(Optional)* For instant React HMR while editing frontend code, run two terminals:
- Terminal 1: `npm run dev:worker`
- Terminal 2: `npm run dev:ui` (opens Vite on `http://localhost:5173` proxying `/api/*` to port `8787`)

---

## 2. Free Cloudflare Deployment (24/7 Push on All Devices)

Cloudflare's free tier gives you an automatic HTTPS URL (required for phone Web Push), 5 GB D1 SQLite storage, and daily Cron Triggers at $0/month.

1. Log in to Cloudflare once:
   ```powershell
   npx wrangler login
   ```
2. Create your remote D1 database:
   ```powershell
   npx wrangler d1 create waitwhat-db
   ```
   Copy the returned `database_id` into `wrangler.jsonc`.
3. Apply all D1 migrations (`0001_init.sql` and `0002_perf_indexes.sql`) to your remote database:
   ```powershell
   npm run db:migrate:remote
   ```
4. Generate production VAPID keys (or reuse the keys generated in `.dev.vars`):
   ```powershell
   npm run generate:vapid
   ```
5. Store your 7 production secrets in Cloudflare (never commit `.dev.vars`; use `mailto:your-email@example.com` for `VAPID_SUBJECT` so Apple/iOS Push accepts it):
   ```powershell
   npx wrangler secret put APP_PIN
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put GEMINI_API_KEY
   npx wrangler secret put VAPID_PUBLIC_KEY
   npx wrangler secret put VAPID_PRIVATE_KEY
   npx wrangler secret put VAPID_SUBJECT
   npx wrangler secret put INGEST_SECRET
   ```
6. Build and deploy:
   ```powershell
   npm run deploy
   ```

Your daily cron (`30 0 * * *` UTC = **08:30 AM UTC+8**) runs automatically even when your PC is turned off.

---

## 3. Enabling Push Notifications

### Windows & Android (Chrome / Edge)
1. Open your deployed `https://...workers.dev` URL (or `http://localhost:8787` on Windows).
2. Unlock once with your PIN.
3. Open **Settings**, toggle **Push notifications** ON, and click **Send test push**.

### iPhone / iPad (iOS 16.4+)
Safari only allows Web Push for installed Home Screen PWAs:
1. Open your deployed HTTPS URL in **Safari**.
2. Tap **Share -> Add to Home Screen**.
3. Launch **WaitWhat** from the new Home Screen icon, unlock with your PIN, open **Settings**, flip **Push notifications** ON, and click **Send test push**.

---

## 4. Optional: Daily `mvanhorn/last30days-skill` GitHub Action

WaitWhat already fetches Hacker News, GitHub, Reddit, and Bluesky directly inside the Cloudflare Worker. If you also want `mvanhorn/last30days-skill` feeding signals daily for free:

1. Push `C:\WaitWhat` to a GitHub repository.
2. In GitHub, open **Settings -> Secrets and variables -> Actions** and add:
   - `WAITWHAT_URL`: your deployed Worker URL (for example `https://waitwhat.your-name.workers.dev`)
   - `WAITWHAT_INGEST_SECRET`: the exact same value you set for `INGEST_SECRET` in Cloudflare
3. The workflow in `.github/workflows/last30days-ingest.yml` runs daily at **08:20 AM UTC+8** (and can be triggered manually from the Actions tab).
