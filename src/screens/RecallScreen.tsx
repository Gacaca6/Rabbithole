import { useCallback, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'framer-motion'
import { Screen } from '@/components/Screen'
import { db } from '@/db/schema'
import { getDueReviews, getPendingByTopic, gradeReview } from '@/db/reviews'
import { GRADES, LADDER, promptForRung, nextIntervalDays } from '@/lib/scheduling'
import { getTopic } from '@/data/topics'
import { getDomain } from '@/data/domains'
import { relativeDay } from '@/lib/date'
import type { Grade, Review, Session } from '@/db/schema'

export function RecallScreen() {
  const due = useLiveQuery(() => getDueReviews(), [], [] as Review[])
  const pending = useLiveQuery(() => getPendingByTopic(), [], new Map<string, Review>())
  const sessions = useLiveQuery(() => db.sessions.toArray(), [], [] as Session[])

  const [index, setIndex] = useState(0)
  const review = due[index]

  const session = useMemo(
    () => (review ? sessions.find((s) => s.topicId === review.topicId) : undefined),
    [review, sessions],
  )

  const onGraded = useCallback(() => {
    // Advance within the batch the user started with rather than re-reading the
    // due list, which would shuffle under them as each answer reschedules.
    setIndex((i) => i + 1)
  }, [])

  if (review && session) {
    return (
      <RecallCard
        key={review.id}
        review={review}
        session={session}
        remaining={due.length - index}
        onGraded={onGraded}
      />
    )
  }

  const upcoming = [...pending.values()].sort((a, b) => a.dueAt - b.dueAt)
  const next = upcoming[0]

  return (
    <Screen title="Recall" subtitle="From memory. That's the whole point.">
      <div className="grid min-h-[55%] place-items-center py-14">
        <div className="max-w-[280px] text-center">
          <div className="mx-auto mb-5 grid size-11 place-items-center rounded-full border border-hairline">
            <svg viewBox="0 0 24 24" fill="none" strokeWidth={1.5} className="size-5 stroke-ink-faint">
              <path d="M20 12a8 8 0 1 1-2.3-5.6" strokeLinecap="round" />
              <path d="M20 4v4h-4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          {next ? (
            <p className="text-[14px] leading-relaxed text-ink-faint">
              Nothing due right now. Your next check-in is{' '}
              <span className="text-ink-dim">{relativeDay(next.dueAt)}</span> — the gap is the part
              that does the work.
            </p>
          ) : (
            <p className="text-[14px] leading-relaxed text-ink-faint">
              Nothing to recall yet. Write up a topic and it will come back to you tomorrow, when
              you have had time to forget a little.
            </p>
          )}
        </div>
      </div>
    </Screen>
  )
}

function RecallCard({
  review,
  session,
  remaining,
  onGraded,
}: {
  review: Review
  session: Session
  remaining: number
  onGraded: () => void
}) {
  const topic = getTopic(review.topicId)
  const domain = topic ? getDomain(topic.domain) : null

  const [attempt, setAttempt] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [saving, setSaving] = useState(false)

  async function grade(value: Grade) {
    if (saving) return
    setSaving(true)
    try {
      await gradeReview(review, value)
      onGraded()
    } finally {
      setSaving(false)
    }
  }

  if (!topic || !domain) return null

  return (
    <div className="relative z-10 flex h-full flex-col">
      <header className="pt-safe shrink-0 px-6">
        <div className="flex items-center justify-between pb-1">
          <h1 className="font-display text-[26px] tracking-tight">Recall</h1>
          <span className="numeric rounded-full border border-hairline px-3 py-1 text-[11px] text-ink-faint">
            {remaining} due
          </span>
        </div>
      </header>

      <div data-scroll className="min-h-0 flex-1 px-6 pb-tabbar">
        <div className="mt-4">
          <span
            className="text-[10.5px] font-semibold tracking-[0.16em] uppercase"
            style={{ color: `var(--ink-${domain.id})` }}
          >
            {domain.label}
          </span>
          <h2 className="mt-1.5 font-display text-[27px] leading-[1.15]">{topic.title}</h2>
        </div>

        <p className="mt-5 rounded-2xl border border-hairline bg-surface px-4 py-3.5 text-[14px] leading-relaxed text-ink-dim">
          {promptForRung(review.intervalDays)}
        </p>

        {!revealed ? (
          <>
            <textarea
              value={attempt}
              onChange={(e) => setAttempt(e.target.value)}
              onPaste={(e) => e.preventDefault()}
              rows={6}
              placeholder="Write what you remember. Don't look yet…"
              className="mt-4 w-full resize-none rounded-2xl border border-hairline bg-field px-4 py-3.5 text-[15px] leading-relaxed"
            />
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="mt-3 h-[50px] w-full rounded-2xl bg-raised text-[15px] font-semibold active:scale-[0.985]"
            >
              Show what I wrote
            </button>
            <p className="mt-3 text-center text-[12px] leading-relaxed text-ink-faint">
              Struggling to remember is not failure — it is the retrieval effort that strengthens
              the memory.
            </p>
          </>
        ) : (
          <AnimatePresence>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            >
              {attempt.trim() && (
                <section className="mt-5">
                  <SectionLabel>What you just remembered</SectionLabel>
                  <p
                    data-selectable
                    className="rounded-2xl border border-hairline bg-surface px-4 py-3.5 text-[14px] leading-relaxed text-ink-dim"
                  >
                    {attempt}
                  </p>
                </section>
              )}

              <section className="mt-5">
                <SectionLabel>What you wrote at the time</SectionLabel>
                <p
                  data-selectable
                  className="rounded-2xl border border-hairline bg-field px-4 py-3.5 text-[15px] leading-relaxed"
                >
                  {session.note}
                </p>
                {session.surprise && (
                  <p className="mt-2 rounded-2xl border border-hairline bg-field px-4 py-3 text-[13.5px] leading-relaxed text-ink-dim">
                    <span className="text-ink-faint">Surprised you: </span>
                    {session.surprise}
                  </p>
                )}
              </section>

              <section className="mt-6">
                <SectionLabel>How close were you?</SectionLabel>
                <div className="grid grid-cols-3 gap-2">
                  {GRADES.map((option) => {
                    const days = nextIntervalDays(review.intervalDays, option.value)
                    return (
                      <button
                        key={option.value}
                        type="button"
                        disabled={saving}
                        onClick={() => void grade(option.value)}
                        className="rounded-2xl border border-hairline bg-surface px-2 py-3 text-center transition-transform duration-150 active:scale-[0.97] disabled:opacity-50"
                      >
                        <div className="text-[14px] font-semibold">{option.label}</div>
                        <div className="numeric mt-0.5 text-[11px] text-ink-faint">
                          {days === LADDER[0] ? 'tomorrow' : `${days} days`}
                        </div>
                      </button>
                    )
                  })}
                </div>
                <p className="mt-3 text-center text-[12px] leading-relaxed text-ink-faint">
                  Nobody sees this but you. Grading honestly is what keeps the schedule useful.
                </p>
              </section>
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </div>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-2 text-[11px] font-semibold tracking-[0.16em] text-ink-faint uppercase">
      {children}
    </h3>
  )
}
