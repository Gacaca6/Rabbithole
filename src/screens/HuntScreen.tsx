import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { getDomain } from '@/data/domains'
import { formatDuration } from '@/lib/date'
import {
  ALARM_MS,
  alarm,
  audioTimeIn,
  cancelAlarm,
  startKeepAlive,
  stopKeepAlive,
  unlockAudio,
} from '@/lib/audio'
import type { Topic } from '@/data/topics'

const DURATIONS = [10, 20, 30] as const

/**
 * How long "Time." stays up before the write-up takes over. Slightly longer
 * than the alarm, so the last pulse is not cut off by the transition.
 */
const HANDOFF_MS = ALARM_MS + 250

interface HuntScreenProps {
  topic: Topic
  onWrite: (startedAt: number, plannedMs: number) => void
  onAbandon: () => void
}

export function HuntScreen({ topic, onWrite, onAbandon }: HuntScreenProps) {
  const domain = getDomain(topic.domain)

  const [plannedMinutes, setPlannedMinutes] = useState<number | null>(null)
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now())
  const startedAt = useRef(Date.now())
  const alarmSounded = useRef(false)

  /**
   * Elapsed time is derived from wall-clock timestamps, never accumulated from
   * ticks. iOS suspends timers the moment the app is backgrounded, so a
   * counter-based timer would silently stop while the user is off researching
   * — which is exactly when it needs to keep running.
   */
  useEffect(() => {
    if (!endsAt) return
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [endsAt])

  /*
   * Sound the alarm when time runs out.
   *
   * The alarm is scheduled up front on the AudioContext clock, which keeps
   * running when the main thread is throttled — so if the app is merely
   * backgrounded it still goes off at the right moment.
   *
   * The visibility handler is the fallback for the case that cannot be
   * covered: iOS fully suspending the app, which drops scheduled audio
   * events. It only fires after an actual hide/show cycle, so an app left
   * open in the foreground never hears the alarm twice.
   */
  useEffect(() => {
    if (!endsAt) return

    const remainingMs = endsAt - Date.now()
    if (remainingMs > 0) alarm(audioTimeIn(remainingMs / 1000))

    let wasHidden = false
    function onVisibility() {
      if (document.hidden) {
        wasHidden = true
        return
      }
      if (!wasHidden) return
      wasHidden = false
      if (Date.now() < endsAt! || alarmSounded.current) return
      alarmSounded.current = true
      unlockAudio()
      alarm()
      stopKeepAlive()
    }

    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [endsAt])

  /*
   * Leaving this screen at all — finished, abandoned, or written up early —
   * calls off the alarm. It was booked on the audio clock when the timer
   * started, so without this a user who finishes in four minutes and writes
   * their note up still gets chimed at six minutes later, from a hunt they
   * already completed.
   */
  useEffect(
    () => () => {
      cancelAlarm()
      stopKeepAlive()
    },
    [],
  )

  const plannedMs = plannedMinutes ? plannedMinutes * 60_000 : 0
  const remaining = endsAt ? Math.max(0, endsAt - now) : plannedMs
  const elapsed = plannedMs - remaining
  const progress = plannedMs > 0 ? Math.min(1, elapsed / plannedMs) : 0
  const finished = Boolean(endsAt) && remaining <= 0

  // Nothing left to wait for, so stop holding the audio session open.
  useEffect(() => {
    if (finished) stopKeepAlive()
  }, [finished])

  /*
   * When the time is up the hunt is over, so this screen retires itself rather
   * than sitting there waiting to be dismissed.
   *
   * onWrite is read through a ref deliberately. This component re-renders
   * twice a second while the timer runs, and the parent passes a fresh
   * callback each time — depending on it directly would reset the timeout on
   * every tick and the hand-off would never fire.
   *
   * If the phone was locked when the timer expired, `finished` only flips on
   * the first tick after the app comes back, so the user returns, hears the
   * alarm, and is handed to the editor.
   */
  const writeRef = useRef(onWrite)
  writeRef.current = onWrite

  useEffect(() => {
    if (!finished) return
    const id = window.setTimeout(
      () => writeRef.current(startedAt.current, plannedMs),
      HANDOFF_MS,
    )
    return () => window.clearTimeout(id)
  }, [finished, plannedMs])

  function start(minutes: number) {
    // Both of these need the user gesture that got us here.
    unlockAudio()
    startKeepAlive()
    setPlannedMinutes(minutes)
    startedAt.current = Date.now()
    setNow(Date.now())
    setEndsAt(Date.now() + minutes * 60_000)
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col bg-canvas"
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      // No exit animation on purpose — see the note in App.tsx. An exit here
      // would need AnimatePresence, which cannot unmount this screen while
      // iOS has requestAnimationFrame stopped.
      transition={{ type: 'spring', stiffness: 320, damping: 36 }}
    >
      <header className="pt-safe shrink-0 px-5">
        <div className="flex items-center justify-between py-3">
          <button
            type="button"
            onClick={onAbandon}
            className="tap-target -ml-2 px-2 text-[14px] text-ink-faint"
          >
            Not now
          </button>
          <span className="text-[11px] tracking-[0.16em] text-ink-faint uppercase">The hunt</span>
          <span className="w-16" />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-7 text-center">
        <span
          className="text-[10.5px] font-semibold tracking-[0.16em] uppercase"
          style={{ color: `var(--ink-${domain.id})` }}
        >
          {domain.label}
        </span>
        <h1 className="mt-2 font-display text-[29px] leading-[1.12]">{topic.title}</h1>
        <p className="mt-3 max-w-[300px] text-[14px] leading-relaxed text-ink-dim">{topic.prompt}</p>

        {topic.claim && (
          <div className="mt-4 max-w-[320px] rounded-2xl border border-hairline bg-surface px-4 py-3 text-left">
            <div className="text-[10px] font-semibold tracking-[0.16em] text-ink-faint uppercase">
              Check this claim
            </div>
            <p className="mt-1.5 text-[13.5px] leading-relaxed">“{topic.claim}”</p>
          </div>
        )}

        {endsAt ? (
          <div className="mt-9">
            <Dial progress={progress} finished={finished}>
              <span className="numeric font-display text-[38px] leading-none">
                {formatDuration(remaining)}
              </span>
            </Dial>
            <p className="mt-5 max-w-[265px] text-[13px] leading-relaxed text-ink-faint">
              {finished
                ? 'Time. Taking you to the write-up while it is still fresh…'
                : 'Put the phone down. Go and look it up properly — books, people, places, the long way round.'}
            </p>
            {!finished && (
              <p className="mt-2 max-w-[265px] text-[12px] leading-relaxed text-ink-faint opacity-70">
                A chime will sound when the time is up. Leave the app open if you can — iPhone
                silences web apps once the screen locks.
              </p>
            )}
          </div>
        ) : (
          <div className="mt-10 w-full max-w-[300px]">
            <p className="mb-3 text-[13px] text-ink-faint">How long will you give it?</p>
            <div className="flex gap-2">
              {DURATIONS.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  onClick={() => start(minutes)}
                  className="numeric tap-target flex-1 rounded-2xl border border-hairline bg-surface py-3 text-[15px] font-semibold transition-transform duration-150 active:scale-[0.97]"
                >
                  {minutes}m
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <footer
        className="shrink-0 px-5 pt-2"
        style={{ paddingBottom: 'calc(var(--safe-bottom) + 1rem)' }}
      >
        <button
          type="button"
          onClick={() => onWrite(startedAt.current, plannedMs)}
          className={`h-[52px] w-full rounded-2xl bg-raised text-[16px] font-semibold transition-transform duration-150 active:scale-[0.985] ${
            finished || !endsAt ? 'glow-ring' : ''
          }`}
        >
          {endsAt ? 'Write it up' : 'Skip the timer and write'}
        </button>
      </footer>
    </motion.div>
  )
}

function Dial({
  progress,
  finished,
  children,
}: {
  progress: number
  finished: boolean
  children: React.ReactNode
}) {
  const RADIUS = 78
  const circumference = 2 * Math.PI * RADIUS

  return (
    <div className="relative mx-auto grid size-[184px] place-items-center">
      <svg viewBox="0 0 184 184" className="absolute inset-0 -rotate-90">
        <circle
          cx="92"
          cy="92"
          r={RADIUS}
          fill="none"
          stroke="var(--color-hairline)"
          strokeWidth="3"
        />
        <circle
          cx="92"
          cy="92"
          r={RADIUS}
          fill="none"
          stroke={finished ? 'var(--color-glow-soft)' : 'var(--color-glow)'}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
          style={{ transition: 'stroke-dashoffset 500ms linear' }}
        />
      </svg>
      {children}
    </div>
  )
}
