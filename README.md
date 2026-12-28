# WaitWhat

An open radar for new agent skills, stacks, terms, and IT drama, minus the hype.

## Why I built this

Look away from tech feeds for four days and suddenly everyone is arguing about three new agent frameworks, two renamed buzzwords, and a "must-have" skill you have never heard of.

I built **WaitWhat** so I can stay updated on recent topics, stacks, skills, and terms without getting left behind, and without donating two hours a day to doomscrolling launch threads.

## What it does

- Scrapes the last 30 days of developer chatter from Hacker News, GitHub, Reddit, Bluesky, and `mvanhorn/last30days-skill`.
- Sorts everything into four feeds: **Skills**, **Techniques**, **Terms**, and **Hot Topics**.
- Keeps the app copy mildly sarcastic while rewriting the actual tech news with `/humanizer` rules so summaries stay plain, factual, and easy to read (no corporate fluff, no buzzword hype).
- Gives every card a **"Confused?"** switch that flips instantly to plain English, an everyday analogy, and a 10-second takeaway. Works offline, costs zero extra API calls.
- Runs on a daily 08:30 AM cron and pushes alerts to Windows, Android, and iPhone so I actually see what dropped.

## How it helps me

- I stop nodding along when someone drops a brand-new term invented last Tuesday.
- I spot genuinely useful agent skills and stacks early, and skip the weekend wrappers that will be abandoned by next Friday.
- Clicking **Got it** or **Save** stays private in your own browser, so anyone can use the feed without messing with anyone else's list.
- No login form and no PIN wall. Manual sync is capped at twice a day (with a 30-minute cooldown) so the free Gemini tier survives friends poking the Sync button.

## Stack (boring and $0 on purpose)

React, Tailwind CSS, Radix UI, Phosphor Icons, Cloudflare Workers, Cloudflare D1 (SQLite), Cron Triggers, WebCrypto Web Push, and Gemini 3.8 Flash free tier.

## Contributing

Found a bug or want to fix something yourself? Read [CONTRIBUTING.md](./CONTRIBUTING.md) first so your PR does not get stuck in limbo (yes, the no-sparkle and no-em-dash rules are real).

## Setup & Deployment

All local dev steps, Cloudflare $0 deployment instructions, iPhone Home Screen push setup, and the optional `last30days-skill` GitHub Action live in **[SETUP.md](./SETUP.md)**.
