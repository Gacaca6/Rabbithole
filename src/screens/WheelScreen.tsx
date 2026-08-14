import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Wheel } from '@/components/Wheel'
import { DOMAINS, getDomain } from '@/data/domains'
import { pickTopic, type Topic } from '@/data/topics'
import { getCompletedTopicIds, getSeenTopics, recordSpin } from '@/db/sessions'
import { chime, thud, tick, unlockAudio } from '@/lib/audio'
import {
  advance,
  angleDelta,
  boostToMinimum,
  createWheelState,
  pointerAngle,
  randomFlick,
  sectorAtAngle,
  SECTOR_DEG,
} from '@/lib/wheelPhysics'

export interface Landing {
  domainIndex: number
  topic: Topic
  spinId: string
}

interface WheelScreenProps {
  dayNumber: number
  landing: Landing | null
  dueCount: number
  spinsToday: number
  dailyLimit: number
  onLanding: (landing: Landing) => void
  onStartHunt: () => void
  onGoToRecall: () => void
}

export function WheelScreen({
  dayNumber,
  landing,
  dueCount,
  spinsToday,
  dailyLimit,
  onLanding,
  onStartHunt,
  onGoToRecall,
}: WheelScreenProps) {
  const discRef = useRef<SVGSVGElement | null>(null)
  const state = useRef(createWheelState())
  const seen = useRef(new Map<string, number>())
  const completed = useRef(new Set<string>())
  const lastTickSector = useRef(0)
  const drag = useRef({ active: false, lastAngle: 0, samples: [] as { at: number; angle: number }[] })

  const [inMotion, setInMotion] = useState(false)
  const landingRef = useRef(landing)
  landingRef.current = landing

  const limitReached = dailyLimit > 0 && spinsToday >= dailyLimit && !landing

  useEffect(() => {
    void getSeenTopics().then((map) => {
      seen.current = map
    })
    void getCompletedTopicIds().then((ids) => {
      completed.current = ids
    })
  }, [])

  const resolveLanding = useCallback(async () => {
    const index = sectorAtAngle(state.current.angle)
    const domain = DOMAINS[index]!
    const topic = pickTopic(domain.id, seen.current, completed.current)
    if (!topic) return
    seen.current.set(topic.id, Date.now())
    const record = await recordSpin(topic)
    onLanding({ domainIndex: index, topic, spinId: record.id })
  }, [onLanding])

  // One animation loop for the lifetime of the screen. It idles at near-zero
  // cost when the wheel is at rest.
  useEffect(() => {
    let frame = 0
    let previous = performance.now()

    function loop(now: number) {
      const dt = Math.min(0.05, (now - previous) / 1000)
      previous = now

      const current = state.current
      const landed = advance(current, dt)

      if (discRef.current) {
        discRef.current.style.transform = `rotate(${current.angle}deg)`
      }

      // A tick per sector boundary crossed — the wheel's only haptic
      // substitute, since iOS Safari has no Vibration API.
      const sector = Math.floor(current.angle / SECTOR_DEG)
      if (sector !== lastTickSector.current) {
        if (current.phase === 'coasting' || current.phase === 'dragging') {
          tick(Math.min(1, Math.abs(current.velocity) / 900))
        }
        lastTickSector.current = sector
      }

      if (landed) {
        thud()
        setInMotion(false)
        void resolveLanding()
      }

      frame = requestAnimationFrame(loop)
    }

    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [resolveLanding])

  function centre() {
    const rect = discRef.current?.getBoundingClientRect()
    if (!rect) return null
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  }

  function onPointerDown(event: React.PointerEvent) {
    if (limitReached) return
    unlockAudio()
    const origin = centre()
    if (!origin) return
    try {
      ;(event.target as HTMLElement).setPointerCapture(event.pointerId)
    } catch {
      /* capture is an optimisation, not a requirement */
    }
    const angle = pointerAngle(origin.x, origin.y, event.clientX, event.clientY)
    drag.current = { active: true, lastAngle: angle, samples: [{ at: performance.now(), angle }] }
    state.current.phase = 'dragging'
    state.current.velocity = 0
    state.current.target = null
    if (landingRef.current) setInMotion(true)
  }

  function onPointerMove(event: React.PointerEvent) {
    if (!drag.current.active) return
    const origin = centre()
    if (!origin) return
    const angle = pointerAngle(origin.x, origin.y, event.clientX, event.clientY)
    const delta = angleDelta(drag.current.lastAngle, angle)
    drag.current.lastAngle = angle
    state.current.angle += delta

    const now = performance.now()
    drag.current.samples.push({ at: now, angle: state.current.angle })
    // Keep only the last 120ms — older samples make a flick feel sluggish.
    while (drag.current.samples.length > 2 && now - drag.current.samples[0]!.at > 120) {
      drag.current.samples.shift()
    }
    if (!inMotion) setInMotion(true)
  }

  function onPointerUp() {
    if (!drag.current.active) return
    drag.current.active = false

    const samples = drag.current.samples
    const first = samples[0]
    const last = samples[samples.length - 1]
    const elapsed = first && last ? (last.at - first.at) / 1000 : 0
    const velocity = first && last && elapsed > 0.01 ? (last.angle - first.angle) / elapsed : 0

    state.current.velocity = boostToMinimum(velocity)
    state.current.phase = 'coasting'
    state.current.target = null
    setInMotion(true)
  }

  const spin = useCallback(() => {
    if (limitReached) return
    if (state.current.phase === 'coasting' || state.current.phase === 'snapping') return
    unlockAudio()
    setInMotion(true)

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // No spin theatre — go straight to a sector and resolve.
      const index = Math.floor(Math.random() * DOMAINS.length)
      state.current.angle = -index * SECTOR_DEG
      state.current.velocity = 0
      state.current.phase = 'idle'
      if (discRef.current) discRef.current.style.transform = `rotate(${state.current.angle}deg)`
      setInMotion(false)
      void resolveLanding()
      return
    }

    state.current.velocity = randomFlick()
    state.current.phase = 'coasting'
    state.current.target = null
  }, [limitReached, resolveLanding])

  const domain = landing ? getDomain(DOMAINS[landing.domainIndex]!.id) : null
  const showResult = Boolean(landing && domain && !inMotion)

  return (
    <div className="relative z-10 flex h-full flex-col">
      <header className="pt-safe shrink-0 px-6">
        <div className="flex items-center justify-between pb-1">
          <h1 className="font-display text-[24px] leading-none tracking-tight">Rabbit Hole</h1>
          <span className="numeric rounded-full border border-hairline px-3 py-1 text-[11px] text-ink-faint">
            Day {dayNumber}
          </span>
        </div>

        {dueCount > 0 && (
          <button
            type="button"
            onClick={onGoToRecall}
            className="mt-2.5 flex w-full items-center gap-3 rounded-2xl border border-hairline bg-surface px-4 py-3 text-left transition-transform duration-150 active:scale-[0.99]"
          >
            <span className="size-2 shrink-0 animate-pulse rounded-full bg-glow-soft" />
            <span className="flex-1 text-[13.5px] leading-snug">
              {dueCount} {dueCount === 1 ? 'topic is' : 'topics are'} ready to recall
            </span>
            <svg viewBox="0 0 24 24" fill="none" strokeWidth={1.8} className="size-4 stroke-ink-faint">
              <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 px-6">
        <div className="w-full max-w-[300px] shrink-0">
          <Wheel
            discRef={discRef}
            selected={showResult ? (landing?.domainIndex ?? null) : null}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
          />
        </div>

        {/* Height is reserved so the wheel doesn't jump when a topic lands. */}
        <div className="flex min-h-[132px] w-full max-w-[360px] items-start justify-center">
          <AnimatePresence mode="wait">
            {showResult && landing && domain ? (
              <motion.div
                key={landing.topic.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="w-full text-center"
              >
                <span
                  className="text-[10.5px] font-semibold tracking-[0.16em] uppercase"
                  style={{ color: `var(--ink-${domain.id})` }}
                >
                  {domain.label}
                </span>
                <h2 className="mt-2 font-display text-[27px] leading-[1.15]">
                  {landing.topic.title}
                </h2>
                <p className="mt-2.5 text-[13.5px] leading-relaxed text-ink-dim">
                  {landing.topic.prompt}
                </p>
              </motion.div>
            ) : (
              <motion.p
                key="idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="max-w-[270px] pt-3 text-center text-[13.5px] leading-relaxed text-ink-faint"
              >
                {inMotion
                  ? 'Finding something you didn’t choose…'
                  : limitReached
                    ? 'That’s your spin for today. One topic, done properly, beats five half-read.'
                    : 'Flick the wheel, then go find out yourself.'}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="shrink-0 px-6 pb-tabbar">
        {showResult ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                unlockAudio()
                chime()
                onStartHunt()
              }}
              className="glow-ring h-[52px] w-full rounded-2xl bg-raised text-[16px] font-semibold transition-transform duration-150 active:scale-[0.985]"
            >
              Start the hunt
            </button>
            {!limitReached && (
              <button
                type="button"
                onClick={spin}
                className="tap-target w-full text-[13px] text-ink-faint"
              >
                Spin again
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={spin}
            disabled={inMotion || limitReached}
            className="glow-ring h-[52px] w-full rounded-2xl bg-raised text-[16px] font-semibold tracking-wide transition-transform duration-150 active:scale-[0.985] disabled:opacity-40"
          >
            {inMotion ? 'Spinning…' : limitReached ? 'Come back tomorrow' : 'Spin'}
          </button>
        )}
      </div>
    </div>
  )
}
