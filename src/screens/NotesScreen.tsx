import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Screen } from '@/components/Screen'
import { NoteDetail, StrengthBar } from '@/components/NoteDetail'
import { listSessions } from '@/db/sessions'
import { getTopicStrengths, type TopicStrength } from '@/db/reviews'
import { getTopic } from '@/data/topics'
import { getDomain } from '@/data/domains'
import type { Session } from '@/db/schema'

export function NotesScreen() {
  const sessions = useLiveQuery(() => listSessions(), [], [] as Session[])
  const strengths = useLiveQuery(() => getTopicStrengths(), [], new Map<string, TopicStrength>())

  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<Session | null>(null)

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return sessions
    return sessions.filter((session) => {
      const topic = getTopic(session.topicId)
      return [
        topic?.title ?? '',
        topic?.tags.join(' ') ?? '',
        session.note,
        session.surprise,
        session.sources.map((s) => s.reference).join(' '),
      ]
        .join(' ')
        .toLowerCase()
        .includes(needle)
    })
  }, [sessions, query])

  if (sessions.length === 0) {
    return (
      <Screen title="Notes" subtitle="Everything you have written up.">
        <div className="grid min-h-[55%] place-items-center py-14">
          <p className="max-w-[260px] text-center text-[14px] leading-relaxed text-ink-faint">
            No notes yet. Spin a topic, go and find out about it, and what you write will live here
            — searchable, and yours.
          </p>
        </div>
      </Screen>
    )
  }

  return (
    <>
      <Screen
        title="Notes"
        subtitle={`${sessions.length} ${sessions.length === 1 ? 'topic' : 'topics'} written up.`}
      >
        <div className="pt-1 pb-1">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your notes…"
            className="tap-target w-full rounded-2xl border border-hairline bg-field px-4 py-2.5 text-[15px]"
            aria-label="Search notes"
          />
        </div>

        {filtered.length === 0 ? (
          <p className="py-12 text-center text-[14px] text-ink-faint">
            Nothing matches “{query.trim()}”.
          </p>
        ) : (
          <ul className="space-y-2 pt-2">
            {filtered.map((session) => (
              <NoteRow
                key={session.id}
                session={session}
                strength={strengths.get(session.topicId)}
                onOpen={() => setOpen(session)}
              />
            ))}
          </ul>
        )}
      </Screen>

      {/* Not wrapped in AnimatePresence — a full-screen sheet must be able to
          close without waiting on an animation frame. See App.tsx. */}
      {open && <NoteDetail session={open} onClose={() => setOpen(null)} />}
    </>
  )
}

function NoteRow({
  session,
  strength,
  onOpen,
}: {
  session: Session
  strength: TopicStrength | undefined
  onOpen: () => void
}) {
  const topic = getTopic(session.topicId)
  if (!topic) return null
  const domain = getDomain(topic.domain)

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="w-full rounded-2xl border border-hairline bg-surface px-4 py-3.5 text-left transition-transform duration-150 active:scale-[0.99]"
      >
        <div className="flex items-center gap-2">
          <span
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: `var(--ink-${domain.id})` }}
          />
          <span className="text-[10.5px] font-semibold tracking-[0.14em] text-ink-faint uppercase">
            {domain.label}
          </span>
          {strength?.due && (
            <span className="ml-auto rounded-full bg-glow-soft px-2 py-0.5 text-[10px] font-semibold text-canvas">
              due
            </span>
          )}
        </div>

        <h3 className="mt-1.5 font-display text-[18px] leading-tight">{topic.title}</h3>
        <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-dim">{session.note}</p>

        <div className="mt-2.5 flex items-center gap-3">
          <StrengthBar value={strength?.strength ?? 0} />
          <span className="numeric shrink-0 text-[11px] text-ink-faint">
            {session.wordCount} words
          </span>
        </div>
      </button>
    </li>
  )
}
