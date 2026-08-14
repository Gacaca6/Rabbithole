import { DOMAIN_IDS, type DomainId } from './domains'
import evidence from './topics/evidence.json'
import body from './topics/body.json'
import systems from './topics/systems.json'
import power from './topics/power.json'
import money from './topics/money.json'
import mind from './topics/mind.json'
import making from './topics/making.json'
import living from './topics/living.json'
import legacy from './topics/legacy.json'

export interface Topic {
  id: string
  domain: DomainId
  title: string
  /** Always a question. The app never explains a topic — it only ever asks. */
  prompt: string
  /**
   * A widely-repeated statement about this topic that the user has to check
   * against sources and rule true, misleading or false.
   *
   * This is the part that cannot be faked. You can paste a summary of a topic;
   * you cannot paste a judgement you did not reach. It is also the exercise
   * that transfers furthest — checking a claim is the skill, the topic is
   * only the occasion for practising it.
   */
  claim: string
  tags: string[]
  /** 1 = approachable, 3 = demanding. */
  difficulty: 1 | 2 | 3
}

/** A topic as written in the per-domain files, where the domain is implied. */
type RawTopic = Omit<Topic, 'domain'>

/**
 * Topics from earlier versions of the bank, kept so that notes written against
 * them still render. Title, tags and domain only — enough for the Notes tab
 * and the web — and deliberately excluded from the wheel.
 */
interface LegacyTopic {
  id: string
  title: string
  tags: string[]
  domain: DomainId
}

/*
 * One file per domain rather than a single bank. It keeps each file small
 * enough to edit by hand, makes conflicts local when topics are added, and
 * removes the repeated "domain" key from several hundred records.
 */
const BY_FILE: Record<DomainId, RawTopic[]> = {
  evidence: evidence as RawTopic[],
  body: body as RawTopic[],
  systems: systems as RawTopic[],
  power: power as RawTopic[],
  money: money as RawTopic[],
  mind: mind as RawTopic[],
  making: making as RawTopic[],
  living: living as RawTopic[],
}

export const TOPICS: Topic[] = DOMAIN_IDS.flatMap((domain) =>
  BY_FILE[domain].map((topic) => ({ ...topic, domain })),
)

const BY_ID = new Map(TOPICS.map((t) => [t.id, t]))

/*
 * Retired topics, resolvable but never served. A live topic always shadows a
 * legacy entry with the same id, so a topic that survived a rewrite keeps
 * working exactly as before.
 */
const LEGACY_BY_ID = new Map<string, Topic>(
  (legacy as LegacyTopic[])
    .filter((t) => !BY_ID.has(t.id))
    .map((t) => [
      t.id,
      {
        ...t,
        prompt: 'This topic has since been retired from the wheel.',
        claim: '',
        difficulty: 2 as const,
      },
    ]),
)

const BY_DOMAIN = new Map<DomainId, Topic[]>(
  DOMAIN_IDS.map((id) => [id, TOPICS.filter((t) => t.domain === id)]),
)

export function getTopic(id: string): Topic | undefined {
  return BY_ID.get(id) ?? LEGACY_BY_ID.get(id)
}

export function topicsInDomain(domain: DomainId): Topic[] {
  return BY_DOMAIN.get(domain) ?? []
}

/**
 * Pick a topic from a domain, in strict preference order:
 *
 *   1. Never spun, never written up — a genuinely new topic.
 *   2. Spun before but abandoned, oldest first. Skipping a topic should not
 *      banish it; you get another chance at it later.
 *   3. Only once every topic in the domain has been written up: the one
 *      finished longest ago.
 *
 * A topic you have actually researched and written up never comes back while
 * anything else remains, because re-researching something you already know is
 * exactly the busywork this app exists to avoid.
 *
 * `seen` maps topic id -> when it was last served (spun, whatever the outcome).
 * `completed` holds every topic that has a note behind it.
 */
export function pickTopic(
  domain: DomainId,
  seen: ReadonlyMap<string, number>,
  completed: ReadonlySet<string> = new Set(),
  random: () => number = Math.random,
): Topic | undefined {
  const pool = topicsInDomain(domain)
  if (pool.length === 0) return undefined

  const available = pool.filter((t) => !completed.has(t.id))

  if (available.length > 0) {
    const fresh = available.filter((t) => !seen.has(t.id))
    if (fresh.length > 0) return fresh[Math.floor(random() * fresh.length)]

    // All that is left are ones previously skipped — oldest first, with a
    // little randomness so it never feels like a fixed rota.
    const byAge = [...available].sort((a, b) => (seen.get(a.id) ?? 0) - (seen.get(b.id) ?? 0))
    const window = byAge.slice(0, Math.max(1, Math.ceil(byAge.length / 3)))
    return window[Math.floor(random() * window.length)]
  }

  // The whole domain has been written up. Rare enough to be an achievement,
  // but it still has to return something rather than leaving the wheel dead.
  const byAge = [...pool].sort((a, b) => (seen.get(a.id) ?? 0) - (seen.get(b.id) ?? 0))
  return byAge[0]
}

/** Topics in a domain that have not been written up yet. */
export function remainingInDomain(domain: DomainId, completed: ReadonlySet<string>): number {
  return topicsInDomain(domain).filter((t) => !completed.has(t.id)).length
}
