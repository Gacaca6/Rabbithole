import { db } from './schema'
import type { Profile, Review, Session, Spin } from './schema'

const FORMAT = 'rabbit-hole-backup'
const VERSION = 1

export interface Backup {
  format: typeof FORMAT
  version: number
  exportedAt: string
  spins: Spin[]
  sessions: Session[]
  reviews: Review[]
  profile: Profile[]
}

export async function exportBackup(): Promise<Backup> {
  const [spins, sessions, reviews, profile] = await Promise.all([
    db.spins.toArray(),
    db.sessions.toArray(),
    db.reviews.toArray(),
    db.profile.toArray(),
  ])
  return {
    format: FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    spins,
    sessions,
    reviews,
    profile,
  }
}

export async function downloadBackup(): Promise<void> {
  const backup = await exportBackup()
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `rabbit-hole-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  // Revoke on the next tick so Safari has finished handing the blob to the
  // share sheet before the URL disappears.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export interface ImportResult {
  spins: number
  sessions: number
  reviews: number
}

/**
 * Merges rather than replaces. Records are keyed by id, so re-importing the
 * same file is a no-op and importing an older backup can only ever add things
 * back — it can never silently delete work done since the export.
 */
export async function importBackup(raw: string): Promise<ImportResult> {
  const parsed = JSON.parse(raw) as Partial<Backup>
  if (parsed.format !== FORMAT) {
    throw new Error('That file is not a Rabbit Hole backup.')
  }
  if (typeof parsed.version !== 'number' || parsed.version > VERSION) {
    throw new Error('That backup was made by a newer version of the app.')
  }

  const spins = parsed.spins ?? []
  const sessions = parsed.sessions ?? []
  const reviews = parsed.reviews ?? []

  await db.transaction('rw', db.spins, db.sessions, db.reviews, async () => {
    if (spins.length) await db.spins.bulkPut(spins)
    if (sessions.length) await db.sessions.bulkPut(sessions)
    if (reviews.length) await db.reviews.bulkPut(reviews)
  })

  return { spins: spins.length, sessions: sessions.length, reviews: reviews.length }
}
