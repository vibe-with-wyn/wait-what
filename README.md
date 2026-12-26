# WaitWhat

A personal radar for new agent skills, stacks, terms, and IT drama, minus the hype.

## Why I built this

Look away from tech feeds for four days and suddenly everyone is arguing about three new agent frameworks, two renamed buzzwords, and a "must-have" skill you have never heard of.

I built **WaitWhat** so I can stay updated on recent topics, stacks, skills, and terms without getting left behind, and without donating two hours a day to doomscrolling launch threads.

## What it does

- **Scrapes actual developer chatter:** Pulls the last 30 days from Hacker News, GitHub, Reddit, Bluesky, and `mvanhorn/last30days-skill`.
- **Sorts the chaos into 4 feeds:** **Skills**, **Techniques**, **Terms**, and **Hot Topics**.
- **Translates marketing back into English:** Uses Gemini with anti-slop rules to split every trending post into **The Hype** vs. **The Reality**.
- **Has a "Confused?" panic switch:** Flip **Simple Mode** on any card for instant plain English, a real-world analogy, and a 10-second takeaway. Zero extra API calls, works offline.
- **Pings me so I actually notice:** Runs on a daily 08:30 AM cron and sends Web Push alerts straight to Windows, Android, and iPhone.

## How it helps me

- I stop nodding along when someone drops a brand-new term invented last Tuesday.
- I spot genuinely useful agent skills and stacks early, and skip the weekend wrappers that will be abandoned by next Friday.
- Clicking **Got it** hides topics I already understand and tells future syncs to stop repeating them.
- A quick PIN lock keeps strangers from touching my feed or burning my free quota.

## Stack (boring and $0 on purpose)

React, Tailwind CSS, Radix UI, Phosphor Icons, Cloudflare Workers, Cloudflare D1 (SQLite), Cron Triggers, WebCrypto Web Push, and Gemini 3.8 Flash free tier.

## Setup & Deployment

All local dev steps, Cloudflare $0 deployment instructions, iPhone Home Screen push setup, and the optional `last30days-skill` GitHub Action live in **[SETUP.md](./SETUP.md)**.
