import { db, newId, type Grade, type Review } from './schema'
import { nextIntervalDays, strengthFor } from '@/lib/scheduling'
import { dueAtFrom } from '@/lib/date'

/** Unanswered reviews that have come due. */
export async function getDueReviews(now: number = Date.now()): Promise<Review[]> {
  const reviews = await db.reviews.where('dueAt').belowOrEqual(now).toArray()
  return reviews.filter((r) => r.answeredAt === null).sort((a, b) => a.dueAt - b.dueAt)
}

export async function countDueReviews(now: number = Date.now()): Promise<number> {
  return (await getDueReviews(now)).length
}

/** The single open review per topic, keyed by topicId. */
export async function getPendingByTopic(): Promise<Map<string, Review>> {
  const reviews = await db.reviews.filter((r) => r.answeredAt === null).toArray()
  const map = new Map<string, Review>()
  for (const review of reviews) {
    const existing = map.get(review.topicId)
    if (!existing || review.dueAt < existing.dueAt) map.set(review.topicId, review)
  }
  return map
}

/**
 * Answering closes the current review and opens the next one. The answered
 * row is kept rather than mutated forward, so a topic carries its full recall
 * history — which is what the web renders as brightness.
 */
export async function gradeReview(review: Review, grade: Grade): Promise<void> {
  const now = Date.now()
  const interval = nextIntervalDays(review.intervalDays, grade)

  await db.transaction('rw', db.reviews, async () => {
    await db.reviews.update(review.id, { grade, answeredAt: now })
    await db.reviews.add({
      id: newId(),
      topicId: review.topicId,
      dueAt: dueAtFrom(now, interval),
      intervalDays: interval,
      grade: null,
      answeredAt: null,
    })
  })
}

export interface TopicStrength {
  /** 0 = just written, 1 = consolidated. */
  strength: number
  intervalDays: number
  nextAt: number
  due: boolean
}

export async function getTopicStrengths(
  now: number = Date.now(),
): Promise<Map<string, TopicStrength>> {
  const pending = await getPendingByTopic()
  const strengths = new Map<string, TopicStrength>()
  for (const [topicId, review] of pending) {
    strengths.set(topicId, {
      strength: strengthFor(review.intervalDays),
      intervalDays: review.intervalDays,
      nextAt: review.dueAt,
      due: review.dueAt <= now,
    })
  }
  return strengths
}

export async function getReviewHistory(topicId: string): Promise<Review[]> {
  const reviews = await db.reviews.where('topicId').equals(topicId).toArray()
  return reviews
    .filter((r) => r.answeredAt !== null)
    .sort((a, b) => (b.answeredAt ?? 0) - (a.answeredAt ?? 0))
}
