import { db, DEFAULT_SETTINGS, type Profile, type Settings } from './schema'
import { dayKey, daysBetweenKeys } from '@/lib/date'

export async function getProfile(): Promise<Profile> {
  const existing = await db.profile.get('me')
  if (existing) return existing

  const fresh: Profile = {
    id: 'me',
    streak: 0,
    longestStreak: 0,
    lastActiveDay: null,
    installedAt: null,
    onboardedAt: null,
    createdAt: Date.now(),
    settings: { ...DEFAULT_SETTINGS },
  }
  await db.profile.put(fresh)
  return fresh
}

export async function updateSettings(patch: Partial<Settings>): Promise<Profile> {
  const profile = await getProfile()
  const next: Profile = { ...profile, settings: { ...profile.settings, ...patch } }
  await db.profile.put(next)
  return next
}

/**
 * Record that the user completed something today.
 *
 * Streaks reward showing up and never punish absence: a missed day resets the
 * count to 1 and that is the entire consequence. No guilt copy, no lost
 * progress, no "you broke your streak" interstitial.
 */
export async function markActiveToday(now: number = Date.now()): Promise<Profile> {
  const profile = await getProfile()
  const today = dayKey(now)

  if (profile.lastActiveDay === today) return profile

  const gap = profile.lastActiveDay ? daysBetweenKeys(profile.lastActiveDay, today) : null
  const streak = gap === 1 ? profile.streak + 1 : 1

  const next: Profile = {
    ...profile,
    streak,
    longestStreak: Math.max(profile.longestStreak, streak),
    lastActiveDay: today,
  }
  await db.profile.put(next)
  return next
}

/**
 * Which day of the user's own journey today is, 1-indexed and counted in local
 * calendar days.
 *
 * Deliberately not the streak. The header reads "Day N", and a streak resets
 * to 1 the moment a day is missed — which would tell someone on their
 * fortieth day that they are on day one. The streak still lives in Profile,
 * where it is labelled as one.
 */
export function dayNumber(profile: Profile, now: number = Date.now()): number {
  return daysBetweenKeys(dayKey(profile.createdAt), dayKey(now)) + 1
}

/** A streak is only "live" if it was continued today or yesterday. */
export function isStreakLive(profile: Profile, now: number = Date.now()): boolean {
  if (!profile.lastActiveDay) return false
  return daysBetweenKeys(profile.lastActiveDay, dayKey(now)) <= 1
}

export async function markInstalled(now: number = Date.now()): Promise<void> {
  const profile = await getProfile()
  if (profile.installedAt) return
  await db.profile.put({ ...profile, installedAt: now })
}

export async function markOnboarded(now: number = Date.now()): Promise<Profile> {
  const profile = await getProfile()
  const next: Profile = { ...profile, onboardedAt: now }
  await db.profile.put(next)
  return next
}

/** Spins taken today, used to enforce the one-a-day limit. */
export async function countSpinsToday(now: number = Date.now()): Promise<number> {
  const today = dayKey(now)
  const spins = await db.spins.toArray()
  return spins.filter((spin) => spin.state !== 'skipped' && dayKey(spin.spunAt) === today).length
}
