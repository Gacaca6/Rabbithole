# Spin & Know — Product & Technical Plan

*A PWA that rebuilds the habit of finding things out yourself.*

---

## 1. Premise

Today's default reflex for any question is to ask an AI. That's fast, but nothing is retained — the
answer arrives fully formed and leaves no trace. This app reintroduces the missing step: **the hunt.**

Spin a wheel, receive a topic you didn't choose, go find out about it yourself, and prove — days
later, from memory — that it stuck.

**Design axiom:** the app never explains a topic to you. It only ever asks.

---

## 2. Locked decisions

| Decision | Choice |
|---|---|
| Enforcement | Recall test + paste block + required sources |
| Data | Fully local (IndexedDB), no accounts, offline-first |
| Topics | Broad general knowledge, hand-curated |
| Visual | Dark, cosmic, neural |
| Platform focus | iPhone / iOS Safari, installed to Home Screen |

---

## 3. Core loop

```
   SPIN            HUNT              CAPTURE           RECALL           CONSOLIDATE
    ●   ────────►   ⏱   ────────►     ✎    ────────►    ?    ────────►     ✷
  random          timed            own words         +24h, from        node joins
  topic           session          + 2 sources       memory only       your graph
```

1. **Spin** — flick the wheel. It lands on a *domain*; a topic is drawn from that domain's pool,
   weighted against your history so nothing repeats until the pool is exhausted.
2. **Hunt** — pick 10 / 20 / 30 minutes. Timer runs. The app deliberately gives you nothing to read.
3. **Capture** — write what you found, in your own words. Paste is disabled. Minimum two sources,
   at least one of them non-search (book, person, place, documentary, museum, manual).
4. **Recall** — 24 hours later the topic returns. Notes hidden. Three retrieval prompts. You grade
   yourself honestly (the app has no way to know, and shouldn't pretend to).
5. **Consolidate** — the topic re-surfaces at 3d, 7d, 21d, 60d. Each successful recall brightens
   its node.

**Why recall is the anti-cheat.** Nothing can stop someone pasting an AI summary into the capture
screen. But knowledge you didn't earn evaporates within a day, and the recall step surfaces that
gap privately, without ever accusing anyone. Cheating simply stops being worth the effort — which
is a far more durable defence than surveillance.

---

## 4. Screens

### 4.1 The Wheel — home
- Full-bleed conic-gradient disc, 8 domain sectors, sitting on near-black.
- Spun by **flick gesture** (velocity from pointer events), not a button. A button exists as fallback.
- Deceleration follows real friction physics; a tick sound fires per sector boundary crossed.
- Reveal: disc recedes and blurs, topic card rises with a stagger.
- One spin available per day by default (configurable). Scarcity protects the ceremony.

### 4.2 Session
- Large countdown, minimal chrome, everything else hidden.
- Optional "sources checklist" scratchpad while hunting.
- Pausing is allowed; abandoning is allowed without penalty (guilt kills retention apps).

### 4.3 Capture
- Distraction-free editor. `onPaste` prevented, with a warm inline explanation the first time.
- Typing-cadence heuristic flags implausible bursts — recorded quietly in the session record,
  never shown as an accusation.
- Source rows: type (web / book / person / place / video / other) + reference.
- "What surprised you?" — one required free-text line. Surprise is the strongest encoding cue there is.

### 4.4 Recall
- Three prompts generated from the *structure* of your own capture, not from AI:
  *"Explain it to a 10-year-old"*, *"Name two facts you recorded"*, *"What surprised you?"*
- Answer first, then reveal your original note side-by-side. Self-grade: Forgot / Fuzzy / Solid.

### 4.5 The Constellation
- Your knowledge graph. Node per topic, edges between shared tags.
- Brightness = recall strength. Dim + pulsing = review due.
- Force-directed layout on canvas; pinch-zoom, tap a node for its history.
- This is the emotional payoff and the shareable artifact. It should be genuinely beautiful.

### 4.6 Profile
- Streak, topics consolidated, domains covered (radar), total hunt time.
- Export / import JSON. Install status. Notification settings.

---

## 5. iOS constraints — designed around, not discovered later

| Constraint | Our response |
|---|---|
| No `beforeinstallprompt` in Safari | Custom Add-to-Home-Screen coach with Share-sheet illustration, shown after first completed spin (once value is proven, not before) |
| No Vibration API | Sound design carries all feedback: per-sector ticks, landing thud, recall chime. Web Audio, preloaded, respects the silent switch |
| Push only when installed, iOS 16.4+ | Notification permission requested only after install is detected; graceful in-app-only fallback otherwise |
| No Background Sync / Periodic Sync | Review queue computed on app open. Push is a nudge, never the source of truth |
| ~7-day storage eviction when not installed | Install is framed as "protect your graph". JSON export as insurance |
| `100vh` is wrong on iOS | `100dvh` throughout, `viewport-fit=cover`, `env(safe-area-inset-*)` on all fixed chrome |
| Rubber-band scroll breaks immersion | `overscroll-behavior: none`, `touch-action` tuned per surface, no tap highlight |
| Older devices throttle heavy paint | Animate only `transform` / `opacity`; graph canvas capped and DPR-aware; full `prefers-reduced-motion` path |

---

## 6. Stack

- **Vite + React + TypeScript**
- **vite-plugin-pwa** (Workbox) — manifest, service worker, offline precache
- **Tailwind CSS** — theme tokens for the cosmic palette
- **Framer Motion** — wheel, transitions, reveals
- **Dexie** — IndexedDB wrapper
- **Canvas 2D** — constellation renderer (no heavy graph library)
- **Web Audio API** — spin ticks and chimes
- No backend. No analytics. No network calls at runtime.

---

## 7. Data model

```ts
Topic     { id, title, prompt, domain, tags[], difficulty }          // bundled JSON, read-only
Spin      { id, topicId, spunAt, state: 'pending'|'done'|'skipped' }
Session   { id, spinId, topicId, startedAt, endedAt, plannedMs,
            note, surprise, sources[], wordCount, integrity{ pasteAttempts, burstFlags } }
Review    { id, topicId, dueAt, intervalDays, ease, grade, answeredAt }
Profile   { streak, lastActiveDay, installedAt, settings{ sound, reducedMotion, dailyLimit } }
```

Graph nodes and edges are **derived** from Sessions + Topic tags at read time — never stored, so
they can never drift out of sync.

Scheduling: SM-2 simplified. Solid → next interval in [1, 3, 7, 21, 60] days. Fuzzy → repeat current.
Forgot → reset to 1 day.

---

## 8. Build phases

**Phase 1 — Foundations** ✅ *complete*
Vite/React/TS scaffold · PWA manifest + service worker · iOS meta, safe areas, dvh, scroll lock ·
Dexie schema + the topic bank · semantic token layer · install coach · icon pipeline.

**The topic bank** — 509 topics across the 8 domains, one JSON file per domain under
`src/data/topics/`, validated by `npm run check:topics` on every build. At one spin a day that is
roughly seventeen months before the wheel runs out, and a topic that has been written up is retired
permanently rather than recycled. The bank is split into its own build chunk so that shipping a
code fix does not make anyone re-download it.

**Phase 1b — Theming** ✅ *complete*
Pure-black canvas with glow retained only on the spin button and the wheel bloom · full light theme
via `:root[data-theme]` overrides · System / Dark / Light control persisted to Dexie and mirrored to
localStorage for a flash-free boot · theme-color meta kept in step with the canvas.

**Phase 2 — The Spin** ✅ *complete*
Flick-gesture physics with frame-rate-independent friction, forward-only settle and exact sector
snapping · Web Audio tick engine synthesising a click per sector boundary plus a landing thud and
a save chime, all generated rather than downloaded · one-spin-a-day limit, switchable in Profile ·
reduced-motion path that resolves instantly · spin persistence and weighted no-repeat selection.

**Phase 2b — First run** ✅ *complete*
Animated in-app splash carrying the app mark · five-panel onboarding with its own artwork per
panel · 22 native `apple-touch-startup-image` launch images across 11 iPhone sizes in both colour
schemes, cached on demand rather than precached.

The launch images are deliberately **blank** — flat canvas colour, no logo. One is still required,
because iOS paints something between the icon tap and React's first render and only honours a
startup image whose media query matches the device exactly; with no match you get a screen you do
not control, and a white flash into a black app is the worst version of that. Putting the mark
there as well would show it twice, static then animating, which reads as two splash screens. Blank
launch image plus the animated in-app splash on the same background is one splash and no flash —
and it costs 62kB across all 22 files instead of 787kB.

**Phase 3 — Session & Capture** ✅ *complete*
Timed hunt with 10/20/30 minute commitment, elapsed derived from wall-clock timestamps so
backgrounding cannot stop it · capture editor with paste block and cadence heuristic · required
"what surprised you?" · sources with an off-the-web requirement · readiness checklist ·
transactional save of session + first review + spin state.

**Phase 4 — Recall & Scheduling** ✅ *complete*
Due queue with tab badge and a banner on the wheel · recall screen that hides the note and asks a
structural prompt chosen by rung · attempt-versus-original reveal · three-way self-grading showing
the real resulting interval · SM-2-lite ladder [1, 3, 7, 21, 60] · full answered history retained
per topic. Outstanding: push notifications once installed.

**Phase 5 — Constellation** ✅ *complete*
Canvas force-directed graph derived at read time · strong edges on shared tags, weak on shared
domain · radius from recall strength plus link count · due nodes pulse · pan, pinch-zoom, tap
hit-testing · auto-fit once the layout settles · node card into the full note.

Obsidian-style behaviours: selecting a node lights its neighbourhood and drops everything
unconnected to 14%, with the connecting edges drawn in the domain's colour · nodes are draggable
and the layout springs around them · physics never fully stops, so the web keeps breathing.

**Phase 5b — Notes** ✅ *complete*
Notes tab with full-text search across titles, tags, notes, surprises and sources · recall-strength
bars · due badges · shared detail sheet reused by the constellation.

**Phase 6 — Polish** ✅ *complete, except push*
Sound design · export/import · stats · route-level code splitting so a slow connection only fetches
the home screen first · offline verified against a production build with the server killed: every
tab, including lazily-loaded chunks, still works with no network at all.

**Push notifications — blocked by design, not by effort.**
Web Push needs a push service and a server to send from. This app has no backend, which is a
deliberate part of the premise. Reviews are surfaced in-app instead: a badge on the Recall tab and
a banner on the wheel. Real scheduled reminders would mean adding a server and giving up
"nothing leaves your phone" — a product decision, not a build task.

**Still open**
Real-device testing on an actual iPhone over HTTPS · trimming the 476kB main bundle (Framer Motion
dominates it) · growing the topic bank beyond 80.

---

## 9. Deliberately out of scope for v1

Accounts, sync, social feed, leaderboards, in-app content or explanations, AI anything at runtime.
Each of these either contradicts the premise or delays the first real user by weeks.

---

## 10. Open naming candidates

Spin & Know · Rabbit Hole · Unprompted · The Wheel of Not Knowing · Findings · Curio
