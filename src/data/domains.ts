export const DOMAIN_IDS = [
  'evidence',
  'body',
  'systems',
  'power',
  'money',
  'mind',
  'making',
  'living',
] as const

export type DomainId = (typeof DOMAIN_IDS)[number]

export interface Domain {
  id: DomainId
  label: string
  /** Shown under the topic on the reveal card. */
  tagline: string
  /** What researching anything in here is meant to give you. */
  payoff: string
  /** Hex, mirrored from the --color-<id> tokens in styles/index.css. */
  color: string
}

/**
 * The eight segments are lenses, not school subjects.
 *
 * A subject taxonomy (History, Science, Art) is a filing system: it says where
 * a topic came from, never why it is worth your time. Cut as lenses, the
 * segment itself states what you get for the effort — and any subject can
 * still enter, provided it arrives as a transferable idea rather than as a
 * fact about a particular object.
 *
 * Wheel order is this array's order. Neighbours are from different hue
 * families so the disc reads clearly at iPhone width.
 */
export const DOMAINS: readonly Domain[] = [
  {
    id: 'evidence',
    label: 'Evidence',
    tagline: 'How to know what is true',
    payoff: 'Judging claims, studies and sources without taking anyone’s word for it.',
    color: '#4FC3F7',
  },
  {
    id: 'body',
    label: 'Body',
    tagline: 'The one you live in',
    payoff: 'What is established about health, and what is merely being sold to you.',
    color: '#E8A33D',
  },
  {
    id: 'systems',
    label: 'Systems',
    tagline: 'Why things behave as they do',
    payoff: 'Feedback, incentives and side effects — why fixes so often backfire.',
    color: '#4DD0A0',
  },
  {
    id: 'power',
    label: 'Power',
    tagline: 'How decisions get made',
    payoff: 'Who actually decides, by what rules, and what recourse you have.',
    color: '#B388FF',
  },
  {
    id: 'money',
    label: 'Money',
    tagline: 'How value moves',
    payoff: 'Interest, risk, insurance and the arithmetic behind most bad deals.',
    color: '#9CE37D',
  },
  {
    id: 'mind',
    label: 'Mind',
    tagline: 'How thinking actually works',
    payoff: 'Memory, attention and bias — including your own, working against you.',
    color: '#FF8FAB',
  },
  {
    id: 'making',
    label: 'Making',
    tagline: 'How the built world works',
    payoff: 'The machines, materials and infrastructure you depend on daily.',
    color: '#7C9EFF',
  },
  {
    id: 'living',
    label: 'Living',
    tagline: 'How to live well',
    payoff: 'Ethics, culture and meaning — the questions that do not have datasets.',
    color: '#FFD166',
  },
] as const

const BY_ID = new Map(DOMAINS.map((d) => [d.id, d]))

export function getDomain(id: DomainId): Domain {
  const domain = BY_ID.get(id)
  if (!domain) throw new Error(`Unknown domain: ${id}`)
  return domain
}

/**
 * Domains used by earlier versions of the app. Spins and sessions stored
 * before the wheel was re-cut still carry these, so anything reading a stored
 * domain has to be able to resolve them or a user's own history breaks.
 */
const LEGACY_DOMAINS: Record<string, DomainId> = {
  history: 'power',
  science: 'evidence',
  earth: 'systems',
  culture: 'living',
  mechanism: 'making',
  art: 'living',
  society: 'power',
  mind: 'mind',
}

export function resolveDomain(id: string): DomainId {
  if (BY_ID.has(id as DomainId)) return id as DomainId
  return LEGACY_DOMAINS[id] ?? 'living'
}
