# Rabbit Hole

A PWA that rebuilds the habit of finding things out yourself.

Spin a wheel, get a topic you didn't choose, research it **without AI**, and prove — days later,
from memory — that it stuck.

> **The one rule:** the app never explains a topic to you. It only ever asks.

There is no AI at runtime, no account, no analytics, and no network calls after the first load.
Everything you write stays in IndexedDB on your own device.

---

## Why the recall test exists

Nothing can stop someone pasting an AI summary into the note editor. But knowledge you didn't earn
evaporates within a day, and the recall step surfaces that gap privately, without ever accusing
anyone. Cheating simply stops being worth the effort — a far more durable defence than
surveillance.

That's also the actual neuroscience: **retrieval practice**, not reading, is what builds retention.

## The loop

```
SPIN  →  HUNT  →  CAPTURE  →  RECALL  →  CONSOLIDATE
 ●        ⏱          ✎           ?            ✷
random   timed    own words   +24h, from   node joins
topic   session  + 2 sources  memory only   your web
```

- **Spin** — flick the wheel. It lands on one of 8 domains and draws a topic you haven't seen.
- **Hunt** — commit 10, 20 or 30 minutes. The app deliberately gives you nothing to read.
- **Capture** — write it in your own words. Paste is disabled. Two sources minimum, at least one
  that isn't a search result.
- **Recall** — the topic returns with your notes hidden. Write what you remember, then compare and
  grade yourself. Intervals follow a simplified SM-2 ladder: 1 → 3 → 7 → 21 → 60 days.
- **Web** — every finished topic becomes a star, linked to the others it shares ideas with.

## Stack

Vite · React 19 · TypeScript (strict) · Tailwind v4 · Framer Motion · Dexie (IndexedDB) ·
vite-plugin-pwa / Workbox · Canvas 2D for the graph · Web Audio for feedback.

No backend. No accounts. Fully offline after first load.

## Local development

```bash
npm install
npm run dev
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server on :5173, exposed on the LAN for device testing |
| `npm run build` | Typecheck then production build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm run icons` | Regenerate every favicon and app icon from `public/icons/icon.svg` |
| `npm run splash` | Regenerate the iOS launch images |

## Deploying

Configured for Vercel via [`vercel.json`](vercel.json) — Vite preset, `dist` output, and headers
that keep `sw.js` and the manifest from ever being served stale (otherwise a deployed update can
never reach a device that already installed the old worker).

## Installing on an iPhone

Safari has no install prompt, so this is manual — the app coaches you through it after your first
completed topic.

1. Open the site in **Safari** (not Chrome — only Safari can install to the Home Screen).
2. Tap **Share** → **Add to Home Screen**.
3. Launch it from the Home Screen icon.

Installing isn't cosmetic. Safari clears IndexedDB for sites you haven't opened in about a week,
and installed web apps are exempt. Profile → Export is your backup either way.

## Known iOS constraints

These are designed around rather than worked around:

- **No Vibration API** in Safari, so every tick and thud is synthesised with Web Audio instead.
- **No `beforeinstallprompt`**, so installation is taught with our own coach UI.
- **No Background Sync**, so the review queue is computed on open.
- **Push notifications need a server.** Web Push requires a push service to send from, and this app
  has no backend by design. Reviews surface in-app instead — a badge on the Recall tab and a banner
  on the wheel.

## Project docs

[`PLAN.md`](PLAN.md) carries the full product and technical plan, including what is built and
what is still open.
