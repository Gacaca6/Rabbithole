import Dexie, { type EntityTable } from 'dexie'
import type { DomainId } from '@/data/domains'
import type { ThemePreference } from '@/lib/theme'
import { dueAtFrom } from '@/lib/date'

/** A wheel spin. Created the moment the wheel stops. */
export interface Spin {
  id: string
  topicId: string
  domain: DomainId
  spunAt: number
  state: 'pending' | 'done' | 'skipped'
}

export type SourceKind = 'web' | 'book' | 'person' | 'place' | 'video' | 'other'

export interface Source {
  kind: SourceKind
  reference: string
}

/**
 * Integrity signals are recorded quietly and never shown to the user as an
 * accusation. They exist so the app can tell honest sessions from pasted ones
 * when weighting review scheduling — not to police anyone.
 */
export interface IntegritySignals {
  pasteAttempts: number
  /** Count of implausibly fast input bursts. */
  burstFlags: number
}

/** The user's ruling on the topic's claim, after checking it against sources. */
export type Verdict = 'true' | 'misleading' | 'false' | 'unclear'

export interface Session {
  id: string
  spinId: string
  topicId: string
  startedAt: number
  endedAt: number | null
  plannedMs: number
  note: string
  /**
   * Verdict on the topic's claim, and the evidence behind it. Absent on
   * sessions written before claims existed.
   */
  verdict?: Verdict
  verdictNote?: string
  /** "What surprised you?" — required, and the strongest encoding cue we have. */
  surprise: string
  sources: Source[]
  wordCount: number
  integrity: IntegritySignals
}

export type Grade = 'forgot' | 'fuzzy' | 'solid'

export interface Review {
  id: string
  topicId: string
  dueAt: number
  intervalDays: number
  grade: Grade | null
  answeredAt: number | null
}

export interface Settings {
  sound: boolean
  dailyLimit: number
  notifications: boolean
  theme: ThemePreference
}

export interface Profile {
  id: 'me'
  streak: number
  longestStreak: number
  /** Local calendar day, 'YYYY-MM-DD'. */
  lastActiveDay: string | null
  installedAt: number | null
  /** Null until the intro has been seen. Undefined on profiles made before it existed. */
  onboardedAt: number | null
  createdAt: number
  settings: Settings
}

class RabbitHoleDB extends Dexie {
  spins!: EntityTable<Spin, 'id'>
  sessions!: EntityTable<Session, 'id'>
  reviews!: EntityTable<Review, 'id'>
  profile!: EntityTable<Profile, 'id'>

  constructor() {
    super('rabbit-hole')

    const stores = {
      spins: 'id, topicId, domain, spunAt, state',
      sessions: 'id, spinId, topicId, startedAt',
      reviews: 'id, topicId, dueAt, answeredAt',
      profile: 'id',
    }

    this.version(1).stores(stores)

    /*
     * v2 — reviews used to be scheduled as `createdAt + days * 24h`, so a note
     * written at 6pm was not due until 6pm the following day and the Recall
     * tab looked empty all morning. Reviews now land on the start of the
     * target calendar day. Rewrite every unanswered review so existing users
     * are not left waiting on the old clock.
     */
    this.version(2)
      .stores(stores)
      .upgrade(async (tx) => {
        await tx
          .table<Review>('reviews')
          .toCollection()
          .modify((review) => {
            if (review.answeredAt !== null) return
            const scheduledAt = review.dueAt - review.intervalDays * 86_400_000
            review.dueAt = dueAtFrom(scheduledAt, review.intervalDays)
          })
      })
  }
}

export const db = new RabbitHoleDB()

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  dailyLimit: 1,
  notifications: false,
  theme: 'system',
}

export function newId(): string {
  return crypto.randomUUID()
}
