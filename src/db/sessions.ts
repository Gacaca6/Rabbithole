import {
  db,
  newId,
  type IntegritySignals,
  type Session,
  type Source,
  type Spin,
  type Verdict,
} from './schema'
import { markActiveToday } from './profile'
import { getTopicStrengths } from './reviews'
import { dueAtFrom } from '@/lib/date'
import type { Topic } from '@/data/topics'

/** Days until the first recall check. Everything after this is scheduled by
 *  grade in the review phase. */
const FIRST_REVIEW_DAYS = 1

export async function recordSpin(topic: Topic): Promise<Spin> {
  const spin: Spin = {
    id: newId(),
    topicId: topic.id,
    domain: topic.domain,
    spunAt: Date.now(),
    state: 'pending',
  }
  await db.spins.add(spin)
  return spin
}

/**
 * Every topic that has a note behind it. These are retired from the wheel for
 * good — a session row only exists once the user has actually written the
 * topic up.
 */
export async function getCompletedTopicIds(): Promise<Set<string>> {
  const sessions = await db.sessions.toArray()
  return new Set(sessions.map((s) => s.topicId))
}

/** topicId -> timestamp last served, used to avoid repeats. */
export async function getSeenTopics(): Promise<Map<string, number>> {
  const spins = await db.spins.toArray()
  const seen = new Map<string, number>()
  for (const spin of spins) {
    const previous = seen.get(spin.topicId) ?? 0
    if (spin.spunAt > previous) seen.set(spin.topicId, spin.spunAt)
  }
  return seen
}

export interface CompleteSessionInput {
  spinId: string
  topicId: string
  startedAt: number
  /** How long the user committed to hunting for, 0 if they skipped the timer. */
  plannedMs: number
  note: string
  surprise: string
  verdict: Verdict
  verdictNote: string
  sources: Source[]
  integrity: IntegritySignals
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}

/**
 * Saves the note, schedules the first recall check, and marks the day active.
 * All four writes go in one transaction — a half-saved session would leave a
 * topic in the graph with nothing behind it.
 */
export async function completeSession(input: CompleteSessionInput): Promise<void> {
  const now = Date.now()

  await db.transaction('rw', db.spins, db.sessions, db.reviews, db.profile, async () => {
    await db.sessions.add({
      id: newId(),
      spinId: input.spinId,
      topicId: input.topicId,
      startedAt: input.startedAt,
      endedAt: now,
      plannedMs: input.plannedMs,
      note: input.note.trim(),
      surprise: input.surprise.trim(),
      verdict: input.verdict,
      verdictNote: input.verdictNote.trim(),
      sources: input.sources,
      wordCount: countWords(input.note),
      integrity: input.integrity,
    })

    await db.reviews.add({
      id: newId(),
      topicId: input.topicId,
      dueAt: dueAtFrom(now, FIRST_REVIEW_DAYS),
      intervalDays: FIRST_REVIEW_DAYS,
      grade: null,
      answeredAt: null,
    })

    await db.spins.update(input.spinId, { state: 'done' })
    await markActiveToday(now)
  })
}

export async function discardSpin(spinId: string): Promise<void> {
  await db.spins.update(spinId, { state: 'skipped' })
}

export interface Totals {
  completed: number
  domains: number
  words: number
  consolidated: number
  huntMs: number
}

export async function getTotals(): Promise<Totals> {
  const sessions = await db.sessions.toArray()
  const spins = await db.spins.where('state').equals('done').toArray()
  const strengths = await getTopicStrengths()

  return {
    completed: sessions.length,
    domains: new Set(spins.map((s) => s.domain)).size,
    words: sessions.reduce((sum, s) => sum + s.wordCount, 0),
    consolidated: [...strengths.values()].filter((s) => s.strength >= 1).length,
    huntMs: sessions.reduce((sum, s) => sum + Math.max(0, (s.endedAt ?? s.startedAt) - s.startedAt), 0),
  }
}

/** Newest first. The Notes tab reads this directly. */
export async function listSessions(): Promise<Session[]> {
  const sessions = await db.sessions.toArray()
  return sessions.sort((a, b) => b.startedAt - a.startedAt)
}
