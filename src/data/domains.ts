export const DOMAIN_IDS = [
  'history',
  'science',
  'mind',
  'earth',
  'culture',
  'mechanism',
  'art',
  'society',
] as const

export type DomainId = (typeof DOMAIN_IDS)[number]

export interface Domain {
  id: DomainId
  label: string
  /** Shown under the topic on the reveal card. */
  tagline: string
  /** Hex, mirrored from the --color-<id> tokens in styles/index.css. */
  color: string
}

/**
 * Wheel order is this array's order. Neighbours are deliberately from
 * different hue families so the disc reads clearly at iPhone width.
 */
export const DOMAINS: readonly Domain[] = [
  {
    id: 'history',
    label: 'History',
    tagline: 'What actually happened',
    color: '#E8A33D',
  },
  {
    id: 'science',
    label: 'Science',
    tagline: 'How the universe behaves',
    color: '#4FC3F7',
  },
  {
    id: 'mind',
    label: 'Mind',
    tagline: 'Thinking about thinking',
    color: '#FF8FAB',
  },
  {
    id: 'earth',
    label: 'Earth',
    tagline: 'The ground under everything',
    color: '#4DD0A0',
  },
  {
    id: 'culture',
    label: 'Culture',
    tagline: 'How people live',
    color: '#FFD166',
  },
  {
    id: 'mechanism',
    label: 'Mechanism',
    tagline: 'How the made world works',
    color: '#7C9EFF',
  },
  {
    id: 'art',
    label: 'Art',
    tagline: 'What people made on purpose',
    color: '#B388FF',
  },
  {
    id: 'society',
    label: 'Society',
    tagline: 'How we organise ourselves',
    color: '#9CE37D',
  },
] as const

const BY_ID = new Map(DOMAINS.map((d) => [d.id, d]))

export function getDomain(id: DomainId): Domain {
  const domain = BY_ID.get(id)
  if (!domain) throw new Error(`Unknown domain: ${id}`)
  return domain
}
