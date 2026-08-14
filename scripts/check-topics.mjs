/**
 * Validates the topic bank. Runs as part of `npm run build`, so a malformed
 * topic can never reach a deploy.
 *
 * The rule this exists to protect: a prompt must ASK, never explain. That
 * cannot be fully checked by a machine, but the cheap structural mistakes can.
 *
 * Run on its own with: npm run check:topics
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const DOMAINS = {
  history: 'h',
  science: 's',
  mind: 'm',
  earth: 'e',
  culture: 'c',
  mechanism: 'k',
  art: 'a',
  society: 'y',
}

const dir = fileURLToPath(new URL('../src/data/topics/', import.meta.url))
const errors = []
const warnings = []
const all = []

for (const [domain, prefix] of Object.entries(DOMAINS)) {
  let topics
  try {
    topics = JSON.parse(readFileSync(`${dir}${domain}.json`, 'utf8'))
  } catch (error) {
    errors.push(`${domain}.json could not be parsed: ${error.message}`)
    continue
  }

  if (!Array.isArray(topics)) {
    errors.push(`${domain}.json must contain an array`)
    continue
  }

  for (const topic of topics) {
    const where = `${domain}:${topic?.id ?? '(no id)'}`

    if (typeof topic?.id !== 'string' || !topic.id) errors.push(`${where} missing id`)
    else if (!topic.id.startsWith(`${prefix}-`)) {
      errors.push(`${where} id should start with "${prefix}-" so ids stay unique across domains`)
    }

    if (typeof topic?.title !== 'string' || topic.title.length < 3) {
      errors.push(`${where} missing or too-short title`)
    }

    if (typeof topic?.prompt !== 'string' || topic.prompt.length < 40) {
      errors.push(`${where} prompt missing or suspiciously short`)
    } else {
      if (topic.prompt.length > 320) warnings.push(`${where} prompt is long (${topic.prompt.length})`)
      // Must end as either a question or a directive to go and find out.
      if (!/[?.]$/.test(topic.prompt.trim())) {
        errors.push(`${where} prompt should end with "?" or "."`)
      }
      // The one rule: the app asks, it never answers.
      if (/\b(because it is|the answer is|this means that|in short,)\b/i.test(topic.prompt)) {
        errors.push(`${where} prompt looks like it is explaining rather than asking`)
      }
    }

    if (!Array.isArray(topic?.tags) || topic.tags.length < 2) {
      errors.push(`${where} needs at least 2 tags — tags are what link nodes in the web`)
    } else {
      for (const tag of topic.tags) {
        if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(tag)) {
          errors.push(`${where} tag "${tag}" should be lowercase-kebab-case`)
        }
      }
      if (topic.tags.length > 6) warnings.push(`${where} has ${topic.tags.length} tags`)
    }

    if (![1, 2, 3].includes(topic?.difficulty)) {
      errors.push(`${where} difficulty must be 1, 2 or 3`)
    }

    all.push({ ...topic, domain })
  }
}

const seenIds = new Map()
const seenTitles = new Map()
for (const topic of all) {
  if (seenIds.has(topic.id)) errors.push(`duplicate id "${topic.id}"`)
  seenIds.set(topic.id, true)

  const title = String(topic.title).toLowerCase().trim()
  if (seenTitles.has(title)) errors.push(`duplicate title "${topic.title}"`)
  seenTitles.set(title, true)
}

// A domain with far fewer topics than the others empties first and starts
// repeating while the rest are still fresh.
const counts = Object.keys(DOMAINS).map((d) => all.filter((t) => t.domain === d).length)
const min = Math.min(...counts)
const max = Math.max(...counts)
if (min > 0 && max / min > 1.6) {
  warnings.push(`domains are unbalanced (${min}–${max}); the smallest will start repeating first`)
}

// Tags used only once cannot link anything to anything.
const tagCounts = new Map()
for (const topic of all) {
  for (const tag of topic.tags ?? []) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1)
}
const orphanTags = [...tagCounts.entries()].filter(([, n]) => n === 1).length
const linkable = all.filter((t) => (t.tags ?? []).some((tag) => tagCounts.get(tag) > 1)).length

console.log(`Topics: ${all.length} across ${Object.keys(DOMAINS).length} domains`)
Object.keys(DOMAINS).forEach((d) => {
  console.log(`  ${d.padEnd(10)} ${String(all.filter((t) => t.domain === d).length).padStart(3)}`)
})
console.log(`Tags: ${tagCounts.size} distinct, ${orphanTags} used only once`)
console.log(`Topics able to link to at least one other: ${linkable}/${all.length}`)

for (const warning of warnings) console.log(`  warning: ${warning}`)

if (errors.length) {
  console.error(`\n${errors.length} error(s):`)
  for (const error of errors) console.error(`  ${error}`)
  process.exit(1)
}
console.log('\nTopic bank OK.')
