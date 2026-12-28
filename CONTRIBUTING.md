# Contributing to WaitWhat

Bug fixes, collector improvements, performance work, and UI polish are welcome. If you plan to change how WaitWhat looks or works in a big way, open an issue first so we can agree on the approach before you spend an evening coding.

## Local setup

Follow [SETUP.md](./SETUP.md) to get WaitWhat running on your machine. The short version:

```powershell
npm install
npm run db:migrate:local
npm run dev
```

For frontend hot reload while editing React components, run `npm run dev:worker` in one terminal and `npm run dev:ui` in another.

Before opening a pull request, run:

```powershell
npm run typecheck
npm run build
```

## House rules

WaitWhat has a few strict rules so the app does not drift into generic AI template territory:

1. Keep the 60/30/10 Ink and Signal Persimmon color system (with Calm Sage reserved for Simple Mode).
2. No capsule fills. Use architectural corners (`4px` to `12px`), hairline borders, and underline tabs instead of `rounded-full` pills.
3. No sparkle, wand, or magic-star icons anywhere. Use **Phosphor Icons** (`@phosphor-icons/react`).
4. Replace native browser widgets with styled Radix UI primitives (custom `ScrollArea`, `Select`, `Switch`, `Dialog`, `Collapsible`, `RadioGroup`, `Tooltip`, and `Toast`).
5. Respect the tone split. App chrome, empty states, toasts, and repo docs can stay dry and slightly sarcastic. Real news cards, starter cards, and Simple Mode explanations must stay plain, accurate, and non-sarcastic without AI clichés.
6. No em dashes anywhere in UI copy, docs, starter data, or prompts. Use commas, colons, parentheses, or shorter sentences instead.
7. Protect the $0 free tier. Do not introduce paid dependencies, heavy JS chunks, or extra D1/Gemini calls that burn through Cloudflare or Google AI Studio free limits.

## Branches and commits

- Always branch off `main` using a clear prefix: `feat/`, `fix/`, `perf/`, `docs/`, or `chore/`.
- Keep each pull request focused on one change.
- Write short Conventional Commit messages (for example, `feat: add RSS collector`, `fix: handle empty Reddit response`, `docs: add contributing guide`).
- Put any database schema or index changes in a new numbered SQL file inside `migrations/`.

## Pull request checklist

- `npm run typecheck` and `npm run build` pass cleanly.
- No secrets, API keys, PINs, or `.dev.vars` files are included in the diff.
- No em dashes, `rounded-full` capsules, or sparkle icons were added.
- If you changed static assets or Service Worker caching behavior, bump `SHELL_CACHE` in `public/sw.js`.
- Include a short summary of what changed and how you tested it in the PR description.

## Reporting bugs

When filing a bug report, include your browser and device (for example, Brave on Windows or Safari PWA on iOS), what you expected to happen, what actually happened, and a screenshot or console error if you have one.

## Code of conduct and license

Participation in this repository is governed by [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md). By contributing, you agree that your contributions will be licensed under the MIT License in [LICENSE](./LICENSE).
