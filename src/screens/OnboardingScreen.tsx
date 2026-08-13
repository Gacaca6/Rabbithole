import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Logo } from '@/components/Logo'
import { DOMAINS } from '@/data/domains'
import { TOPICS } from '@/data/topics'
import { unlockAudio } from '@/lib/audio'

interface Panel {
  key: string
  title: string
  body: string
  art: 'logo' | 'wheel' | 'recall' | 'web'
}

const PANELS: Panel[] = [
  {
    key: 'why',
    title: 'You used to look things up',
    body: 'Answers arrive finished now. Nothing is searched for, so nothing is remembered. This app puts the searching back.',
    art: 'logo',
  },
  {
    key: 'spin',
    title: 'Spin, then go and find out',
    body: `${TOPICS.length} topics across ${DOMAINS.length} domains, and you don't get to choose. Flick the wheel, take what it gives you, and research it the long way — books, people, places, the real internet.`,
    art: 'wheel',
  },
  {
    key: 'write',
    title: 'Write it in your own words',
    body: 'Pasting is switched off, and you need at least one source that is not a search result. Rewriting something yourself is the part that does the encoding.',
    art: 'recall',
  },
  {
    key: 'recall',
    title: 'Then prove it stuck',
    body: 'A day later the topic comes back with your notes hidden, and you write what you remember. Retrieving a memory is what strengthens it — and it is why copying an answer in gets you nothing.',
    art: 'recall',
  },
  {
    key: 'web',
    title: 'Watch the web grow',
    body: 'Every topic becomes a star, linked to the others it shares ideas with. No AI, no account, no internet needed after the first load. Everything stays on your phone.',
    art: 'web',
  },
]

export function OnboardingScreen({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0)
  const panel = PANELS[index]!
  const isLast = index === PANELS.length - 1

  function next() {
    unlockAudio()
    if (isLast) onDone()
    else setIndex((i) => i + 1)
  }

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-canvas">
      <div className="pt-safe flex shrink-0 items-center justify-between px-6">
        <div className="flex gap-1.5" role="progressbar" aria-valuenow={index + 1} aria-valuemax={PANELS.length}>
          {PANELS.map((p, i) => (
            <span
              key={p.key}
              className="h-1 rounded-full transition-all duration-300"
              style={{
                width: i === index ? 22 : 7,
                backgroundColor: i <= index ? 'var(--color-glow-soft)' : 'var(--color-hairline)',
              }}
            />
          ))}
        </div>
        {!isLast && (
          <button type="button" onClick={onDone} className="tap-target px-2 text-[13px] text-ink-faint">
            Skip
          </button>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-8 text-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={panel.key}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center"
          >
            <Art kind={panel.art} />
            <h1 className="mt-8 font-display text-[30px] leading-[1.1]">{panel.title}</h1>
            <p className="mt-3.5 max-w-[320px] text-[14.5px] leading-relaxed text-ink-dim">
              {panel.body}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="shrink-0 px-6" style={{ paddingBottom: 'calc(var(--safe-bottom) + 1.25rem)' }}>
        <button
          type="button"
          onClick={next}
          className="glow-ring h-[52px] w-full rounded-2xl bg-raised text-[16px] font-semibold transition-transform duration-150 active:scale-[0.985]"
        >
          {isLast ? 'Start' : 'Next'}
        </button>
      </div>
    </div>
  )
}

function Art({ kind }: { kind: Panel['art'] }) {
  if (kind === 'logo') {
    return (
      <div className="relative">
        <Glow />
        <Logo className="relative size-[124px]" />
      </div>
    )
  }

  if (kind === 'wheel') {
    return (
      <div className="relative grid size-[124px] place-items-center">
        <Glow />
        <svg viewBox="0 0 100 100" className="relative size-full">
          {DOMAINS.map((domain, i) => {
            const start = (i * 45 - 90 - 22.5) * (Math.PI / 180)
            const end = (i * 45 - 90 + 22.5) * (Math.PI / 180)
            const r = 44
            return (
              <path
                key={domain.id}
                d={`M50 50 L${50 + r * Math.cos(start)} ${50 + r * Math.sin(start)} A${r} ${r} 0 0 1 ${50 + r * Math.cos(end)} ${50 + r * Math.sin(end)} Z`}
                fill={domain.color}
                stroke="var(--color-canvas)"
                strokeWidth={1}
                opacity={0.9}
              />
            )
          })}
          <circle cx="50" cy="50" r="9" fill="var(--color-canvas)" />
          <circle cx="50" cy="50" r="3" fill="var(--color-glow-soft)" />
        </svg>
      </div>
    )
  }

  if (kind === 'recall') {
    return (
      <div className="relative grid size-[124px] place-items-center">
        <Glow />
        <svg viewBox="0 0 100 100" fill="none" className="relative size-[86px]">
          <rect
            x="18"
            y="14"
            width="64"
            height="72"
            rx="10"
            stroke="var(--color-glow-soft)"
            strokeWidth="2.5"
          />
          <path
            d="M31 34h38M31 46h38M31 58h24"
            stroke="var(--color-ink-faint)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="70" cy="68" r="16" fill="var(--color-canvas)" />
          <path
            d="M78 68a8 8 0 1 1-2.3-5.6M78 62v4h-4"
            stroke="var(--color-glow-soft)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    )
  }

  return (
    <div className="relative grid size-[124px] place-items-center">
      <Glow />
      <svg viewBox="0 0 100 100" className="relative size-[96px]">
        <g stroke="var(--color-ink-faint)" strokeWidth="1.2" opacity="0.6">
          <path d="M26 32 50 54M74 26 50 54M50 54 38 78M50 54 76 66" />
        </g>
        {[
          { x: 26, y: 32, r: 6, c: DOMAINS[1]!.color },
          { x: 74, y: 26, r: 5, c: DOMAINS[0]!.color },
          { x: 50, y: 54, r: 8, c: DOMAINS[6]!.color },
          { x: 38, y: 78, r: 4.5, c: DOMAINS[3]!.color },
          { x: 76, y: 66, r: 5.5, c: DOMAINS[2]!.color },
        ].map((node) => (
          <circle
            key={`${node.x}-${node.y}`}
            cx={node.x}
            cy={node.y}
            r={node.r}
            fill={node.c}
          />
        ))}
      </svg>
    </div>
  )
}

function Glow() {
  return (
    <div
      aria-hidden
      className="absolute inset-[-35%] rounded-full blur-3xl"
      style={{
        opacity: 'var(--glow-strength)',
        background:
          'radial-gradient(circle, color-mix(in oklab, var(--color-glow) 60%, transparent), transparent 68%)',
      }}
    />
  )
}
