import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'framer-motion'
import { getReviewHistory, getTopicStrengths, type TopicStrength } from '@/db/reviews'
import { getTopic } from '@/data/topics'
import { getDomain } from '@/data/domains'
import { relativeDay } from '@/lib/date'
import { LADDER } from '@/lib/scheduling'
import type { Review, Session } from '@/db/schema'

export function StrengthBar({ value }: { value: number }) {
  return (
    <div className="flex flex-1 gap-1" aria-label={`Recall strength ${Math.round(value * 100)}%`}>
      {LADDER.map((_, i) => {
        // The first segment is always lit: writing the note at all is the
        // first rung. An entirely empty bar reads as a bug, not as "new".
        const filled = i === 0 || value >= i / (LADDER.length - 1)
        return (
          <span
            key={i}
            className="h-1 flex-1 rounded-full transition-colors duration-300"
            style={{
              backgroundColor: filled ? 'var(--color-glow-soft)' : 'var(--color-hairline)',
            }}
          />
        )
      })}
    </div>
  )
}

export function NoteDetail({ session, onClose }: { session: Session; onClose: () => void }) {
  const topic = getTopic(session.topicId)
  const history = useLiveQuery(
    () => getReviewHistory(session.topicId),
    [session.topicId],
    [] as Review[],
  )
  const strengths = useLiveQuery(() => getTopicStrengths(), [], new Map<string, TopicStrength>())

  if (!topic) return null
  const domain = getDomain(topic.domain)
  const strength = strengths.get(session.topicId)

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col bg-canvas"
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      // No exit animation on purpose. This sheet covers the whole screen, and
      // an AnimatePresence exit cannot complete while iOS has
      // requestAnimationFrame stopped — leaving it stuck over the app.
      transition={{ type: 'spring', stiffness: 320, damping: 36 }}
    >
      <header className="pt-safe shrink-0 border-b border-hairline">
        <div className="flex items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="tap-target -ml-2 grid place-items-center px-2 text-ink-dim"
            aria-label="Close note"
          >
            <svg viewBox="0 0 24 24" fill="none" strokeWidth={1.8} className="size-5 stroke-current">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
          <div className="min-w-0 flex-1">
            <div
              className="text-[10px] font-semibold tracking-[0.14em] uppercase"
              style={{ color: `var(--ink-${domain.id})` }}
            >
              {domain.label}
            </div>
            <h1 className="truncate font-display text-[17px] leading-tight">{topic.title}</h1>
          </div>
        </div>
      </header>

      <div data-scroll className="min-h-0 flex-1 px-5 pb-8">
        <div className="mt-4 flex items-center gap-3">
          <StrengthBar value={strength?.strength ?? 0} />
          <span className="numeric shrink-0 text-[11.5px] text-ink-faint">
            {strength ? `back ${relativeDay(strength.nextAt)}` : 'no review scheduled'}
          </span>
        </div>

        <Block label="What you found">
          <p data-selectable className="whitespace-pre-wrap">
            {session.note}
          </p>
        </Block>

        {session.surprise && (
          <Block label="What surprised you">
            <p data-selectable className="whitespace-pre-wrap">
              {session.surprise}
            </p>
          </Block>
        )}

        <Block label={`Sources (${session.sources.length})`}>
          <ul className="space-y-2">
            {session.sources.map((source, i) => (
              <li key={i} className="flex gap-2.5">
                <span className="shrink-0 text-[12px] text-ink-faint capitalize">{source.kind}</span>
                <span data-selectable className="min-w-0 flex-1 break-words text-[14px]">
                  {source.reference}
                </span>
              </li>
            ))}
          </ul>
        </Block>

        {history.length > 0 && (
          <Block label={`Recall history (${history.length})`}>
            <ul className="space-y-1.5">
              {history.map((review) => (
                <li key={review.id} className="flex items-center justify-between text-[13px]">
                  <span className="text-ink-dim capitalize">{review.grade}</span>
                  <span className="numeric text-[12px] text-ink-faint">
                    {new Date(review.answeredAt ?? 0).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          </Block>
        )}

        <Block label="Tags">
          <div className="flex flex-wrap gap-1.5">
            {topic.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-hairline px-2.5 py-1 text-[11.5px] text-ink-dim"
              >
                {tag}
              </span>
            ))}
          </div>
        </Block>
      </div>
    </motion.div>
  )
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-[11px] font-semibold tracking-[0.16em] text-ink-faint uppercase">
        {label}
      </h2>
      <div className="rounded-2xl border border-hairline bg-surface px-4 py-3.5 text-[14.5px] leading-relaxed">
        {children}
      </div>
    </section>
  )
}
