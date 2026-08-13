import type { Grade } from '@/db/schema'

/**
 * Spaced repetition, SM-2 simplified to a fixed ladder.
 *
 * The full SM-2 ease-factor model is tuned for decks of hundreds of cards
 * reviewed daily. This app produces at most one new topic a day, so the
 * per-card ease factor never gathers enough data to mean anything — a fixed
 * ladder is both more predictable for the user and easier to explain.
 */
export const LADDER = [1, 3, 7, 21, 60] as const

/** A topic that has reached the top rung is treated as consolidated. */
export const CONSOLIDATED_DAYS = LADDER[LADDER.length - 1]

export function ladderIndex(days: number): number {
  let index = 0
  for (let i = 0; i < LADDER.length; i += 1) {
    if (LADDER[i]! <= days) index = i
  }
  return index
}

export function nextIntervalDays(currentDays: number, grade: Grade): number {
  const index = ladderIndex(currentDays)
  if (grade === 'solid') return LADDER[Math.min(index + 1, LADDER.length - 1)]!
  if (grade === 'fuzzy') return LADDER[index]!
  return LADDER[0]!
}

/** 0 → just written, 1 → consolidated. Drives node brightness in the web. */
export function strengthFor(intervalDays: number): number {
  return ladderIndex(intervalDays) / (LADDER.length - 1)
}

/**
 * Recall prompts are structural — they are derived from the shape of the
 * user's own note, never generated. Rotating by rung means the same topic is
 * interrogated from a different angle each time it comes back.
 */
export const RECALL_PROMPTS = [
  'Explain it to someone who has never heard of it.',
  'What are two specific things you wrote down?',
  'What surprised you about it — and why?',
  'Where would this connect to something else you know?',
  'If you had to teach it in one sentence, what would it be?',
] as const

export function promptForRung(intervalDays: number): string {
  return RECALL_PROMPTS[ladderIndex(intervalDays) % RECALL_PROMPTS.length]!
}

export const GRADES: { value: Grade; label: string; hint: string }[] = [
  { value: 'forgot', label: 'Forgot', hint: 'back tomorrow' },
  { value: 'fuzzy', label: 'Fuzzy', hint: 'same again' },
  { value: 'solid', label: 'Solid', hint: 'further out' },
]
