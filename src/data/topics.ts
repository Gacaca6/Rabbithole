import raw from './topics.json'
import { DOMAIN_IDS, type DomainId } from './domains'

export interface Topic {
  id: string
  domain: DomainId
  title: string
  /** Always a question. The app never explains a topic — it only ever asks. */
  prompt: string
  tags: string[]
  /** 1 = approachable, 3 = demanding. */
  difficulty: 1 | 2 | 3
}

export const TOPICS = raw as Topic[]

const BY_ID = new Map(TOPICS.map((t) => [t.id, t]))

const BY_DOMAIN = new Map<DomainId, Topic[]>(
  DOMAIN_IDS.map((id) => [id, TOPICS.filter((t) => t.domain === id)]),
)

export function getTopic(id: string): Topic | undefined {
  return BY_ID.get(id)
}

export function topicsInDomain(domain: DomainId): Topic[] {
  return BY_DOMAIN.get(domain) ?? []
}

/**
 * Pick a topic from a domain, never repeating until that domain's pool is
 * exhausted. Once exhausted, the pool resets and the least-recently-seen
 * topics come back first.
 *
 * `seen` maps topic id -> timestamp it was last served.
 */
export function pickTopic(
  domain: DomainId,
  seen: ReadonlyMap<string, number>,
  random: () => number = Math.random,
): Topic | undefined {
  const pool = topicsInDomain(domain)
  if (pool.length === 0) return undefined

  const unseen = pool.filter((t) => !seen.has(t.id))
  if (unseen.length > 0) {
    return unseen[Math.floor(random() * unseen.length)]
  }

  // Everything has been served at least once: fall back to the oldest.
  const oldest = [...pool].sort((a, b) => (seen.get(a.id) ?? 0) - (seen.get(b.id) ?? 0))
  // Choose randomly among the oldest third so it doesn't feel like a fixed cycle.
  const window = oldest.slice(0, Math.max(1, Math.ceil(oldest.length / 3)))
  return window[Math.floor(random() * window.length)]
}
