# Rabbit Hole

A PWA that rebuilds the habit of finding things out yourself. Spin a wheel, get a topic you didn't
choose, research it without AI, and prove days later — from memory — that it stuck.

> This file intentionally overrides `../CLAUDE.md` (an unrelated academic-research-assistant
> configuration that lives in the parent `Downloads` folder). Ignore it entirely.

Full product and technical plan: [PLAN.md](PLAN.md)

## The one rule

**The app never explains a topic to the user. It only ever asks.**

There is no AI at runtime, no generated content, no network calls, no analytics. An app arguing
against outsourced thinking cannot outsource its own. Topic banks are hand-curated; recall prompts
are structural, derived from the shape of the user's own notes.

## Stack

Vite · React · TypeScript · Tailwind v4 (CSS-first `@theme`) · Framer Motion · Dexie (IndexedDB) ·
vite-plugin-pwa · Canvas 2D for the constellation · Web Audio for feedback.

Fully local. No backend, no accounts.

## iOS is the target, not an afterthought

Every layout and interaction decision is made for iPhone Safari, installed to the Home Screen.

- Use `100dvh`, never `100vh`.
- All fixed chrome respects `env(safe-area-inset-*)`.
- Animate `transform` and `opacity` only. Never animate layout properties.
- There is **no Vibration API** on iOS Safari — feedback is sound plus visual, never haptics.
- There is **no `beforeinstallprompt`** on Safari — installation uses our own coach UI.
- Push and durable storage both require the app to be installed. Treat install as a core flow.
- Honour `prefers-reduced-motion` with a real alternative path, not just disabled animation.

## Tone

Warm, curious, never scolding. The paste block and the recall test are framed as how learning
works, not as accusations. Missing a day costs a streak; it never earns a guilt message.

## Conventions

- TypeScript strict. No `any`.
- Graph nodes and edges are **derived** from sessions at read time, never persisted.
- Topics are read-only bundled data; user data lives only in Dexie.
- Prefer plain CSS custom properties in `@theme` over ad-hoc colour values in components.
