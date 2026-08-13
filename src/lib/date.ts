/** Local calendar day key, 'YYYY-MM-DD'. Never use UTC here — streaks are
 *  experienced in the user's own timezone, not the server's (there is no server). */
export function dayKey(at: number | Date = Date.now()): string {
  const d = at instanceof Date ? at : new Date(at)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Whole local days between two day keys. */
export function daysBetweenKeys(from: string, to: string): number {
  const a = new Date(`${from}T00:00:00`)
  const b = new Date(`${to}T00:00:00`)
  return Math.round((b.getTime() - a.getTime()) / 86_400_000)
}

export function startOfTomorrow(at: number = Date.now()): number {
  const d = new Date(at)
  d.setHours(24, 0, 0, 0)
  return d.getTime()
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/** "in 3 days", "tomorrow", "today". Used for review scheduling copy. */
export function relativeDay(target: number, now: number = Date.now()): string {
  const diff = daysBetweenKeys(dayKey(now), dayKey(target))
  if (diff <= 0) return 'today'
  if (diff === 1) return 'tomorrow'
  return `in ${diff} days`
}
