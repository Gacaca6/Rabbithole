import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { getDomain } from '@/data/domains'
import type { Topic } from '@/data/topics'
import { completeSession, countWords, discardSpin } from '@/db/sessions'
import type { Source, SourceKind, Verdict } from '@/db/schema'

const VERDICTS: { value: Verdict; label: string }[] = [
  { value: 'true', label: 'True' },
  { value: 'misleading', label: 'Misleading' },
  { value: 'false', label: 'False' },
  { value: 'unclear', label: 'Can’t tell' },
]

const MIN_WORDS = 30
const MIN_SOURCES = 2

const SOURCE_KINDS: { value: SourceKind; label: string; offline: boolean }[] = [
  { value: 'web', label: 'Web page', offline: false },
  { value: 'book', label: 'Book', offline: true },
  { value: 'person', label: 'A person', offline: true },
  { value: 'place', label: 'A place', offline: true },
  { value: 'video', label: 'Video', offline: false },
  { value: 'other', label: 'Something else', offline: true },
]

interface CaptureScreenProps {
  topic: Topic
  spinId: string
  /** When the hunt began, so the saved session records real elapsed time. */
  startedAt: number
  plannedMs: number
  onClose: () => void
  onSaved: () => void
}

export function CaptureScreen({
  topic,
  spinId,
  startedAt,
  plannedMs,
  onClose,
  onSaved,
}: CaptureScreenProps) {
  const domain = getDomain(topic.domain)

  const [note, setNote] = useState('')
  const [surprise, setSurprise] = useState('')
  const [sources, setSources] = useState<Source[]>([
    { kind: 'web', reference: '' },
    { kind: 'book', reference: '' },
  ])
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [verdictNote, setVerdictNote] = useState('')
  const [pasteNotice, setPasteNotice] = useState(false)
  const [saving, setSaving] = useState(false)

  const integrity = useRef({ pasteAttempts: 0, burstFlags: 0 })
  const lastInput = useRef({ at: 0, length: 0 })

  /**
   * Paste is blocked rather than detected. It is not unbreakable — nothing is —
   * but it turns copying an answer in from a frictionless reflex into a
   * deliberate act, which is the whole of habit design.
   */
  const blockPaste = useCallback((event: React.ClipboardEvent) => {
    event.preventDefault()
    integrity.current.pasteAttempts += 1
    setPasteNotice(true)
  }, [])

  useEffect(() => {
    if (!pasteNotice) return
    const timer = setTimeout(() => setPasteNotice(false), 4200)
    return () => clearTimeout(timer)
  }, [pasteNotice])

  /** A hundred characters arriving inside a tick is not typing. Recorded
   *  quietly for review weighting; never shown to the user as an accusation. */
  const onNoteChange = useCallback((value: string) => {
    const now = performance.now()
    const delta = value.length - lastInput.current.length
    if (delta > 60 && now - lastInput.current.at < 250) {
      integrity.current.burstFlags += 1
    }
    lastInput.current = { at: now, length: value.length }
    setNote(value)
  }, [])

  const words = useMemo(() => countWords(note), [note])
  const filledSources = sources.filter((s) => s.reference.trim().length > 0)
  const hasOfflineSource = filledSources.some(
    (s) => SOURCE_KINDS.find((k) => k.value === s.kind)?.offline,
  )

  const needsVerdict = Boolean(topic.claim)

  const checks = [
    { done: words >= MIN_WORDS, label: `${MIN_WORDS} words in your own words`, detail: `${words}/${MIN_WORDS}` },
    ...(needsVerdict
      ? [{ done: verdict !== null && verdictNote.trim().length >= 10, label: 'A ruling on the claim, with evidence', detail: '' }]
      : []),
    { done: surprise.trim().length >= 3, label: 'One thing that surprised you', detail: '' },
    {
      done: filledSources.length >= MIN_SOURCES && hasOfflineSource,
      label: `${MIN_SOURCES} sources, one off the web`,
      detail: `${filledSources.length}/${MIN_SOURCES}`,
    },
  ]
  const ready = checks.every((c) => c.done)

  async function save() {
    if (!ready || saving) return
    setSaving(true)
    try {
      await completeSession({
        spinId,
        topicId: topic.id,
        startedAt,
        plannedMs,
        note,
        surprise,
        verdict: verdict ?? 'unclear',
        verdictNote,
        sources: filledSources.map((s) => ({ ...s, reference: s.reference.trim() })),
        integrity: { ...integrity.current },
      })
      onSaved()
    } finally {
      setSaving(false)
    }
  }

  async function abandon() {
    await discardSpin(spinId)
    onClose()
  }

  function updateSource(index: number, patch: Partial<Source>) {
    setSources((current) => current.map((s, i) => (i === index ? { ...s, ...patch } : s)))
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col bg-canvas"
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      // No exit animation on purpose — see the note in App.tsx. Saving must
      // close this sheet even when the app has just come back from being
      // backgrounded, and an exit animation cannot guarantee that.
      transition={{ type: 'spring', stiffness: 320, damping: 36 }}
    >
      <header className="pt-safe shrink-0 border-b border-hairline bg-canvas/90 backdrop-blur-xl">
        <div className="flex items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={abandon}
            className="tap-target -ml-2 grid place-items-center px-2 text-ink-dim"
            aria-label="Discard and close"
          >
            <svg viewBox="0 0 24 24" fill="none" strokeWidth={1.8} className="size-5 stroke-current">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
          <div className="min-w-0 flex-1">
            <div
              className="text-[10px] font-semibold tracking-[0.14em] uppercase"
              style={{ color: `var(--ink-${domain.id})` }}
            >
              {domain.label}
            </div>
            <h1 className="truncate font-display text-[17px] leading-tight">{topic.title}</h1>
          </div>
        </div>
      </header>

      <div data-scroll className="min-h-0 flex-1 px-5 pb-6">
        <p className="mt-5 rounded-2xl border border-hairline bg-surface px-4 py-3.5 text-[13px] leading-relaxed text-ink-dim">
          {topic.prompt}
        </p>

        <Field
          label="What did you find?"
          hint="Your words, not a source's. Rewriting is what does the encoding."
        >
          <AutoTextarea
            value={note}
            onChange={onNoteChange}
            onPaste={blockPaste}
            placeholder="Start with the thing you'd tell a friend first…"
            minRows={5}
          />
          <div className="mt-2 flex items-center justify-between text-[12px]">
            <span className="numeric text-ink-faint">
              {words} {words === 1 ? 'word' : 'words'}
            </span>
            <span className="numeric text-ink-faint">
              {words >= MIN_WORDS ? 'enough to work with' : `${MIN_WORDS - words} to go`}
            </span>
          </div>
        </Field>

        {needsVerdict && (
          <Field
            label="The claim"
            hint="You were asked to check this. Rule on it, and say what your sources actually showed."
          >
            <p className="mb-3 rounded-2xl border border-hairline bg-surface px-4 py-3 text-[14px] leading-relaxed">
              “{topic.claim}”
            </p>
            <div
              role="radiogroup"
              aria-label="Your verdict on the claim"
              className="mb-2 grid grid-cols-4 gap-1.5"
            >
              {VERDICTS.map((option) => {
                const active = verdict === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setVerdict(option.value)}
                    className={`tap-target rounded-xl border px-1 text-[12.5px] font-medium transition-colors duration-200 ${
                      active
                        ? 'border-transparent bg-selected text-ink shadow-sm'
                        : 'border-hairline text-ink-faint'
                    }`}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
            <AutoTextarea
              value={verdictNote}
              onChange={setVerdictNote}
              onPaste={blockPaste}
              placeholder="What did your sources actually say?"
              minRows={2}
            />
          </Field>
        )}

        <Field
          label="What surprised you?"
          hint="Surprise is the strongest memory cue there is. One line is plenty."
        >
          <AutoTextarea
            value={surprise}
            onChange={setSurprise}
            onPaste={blockPaste}
            placeholder="I had no idea that…"
            minRows={2}
          />
        </Field>

        <Field label="Where did you find it?" hint="At least one that isn't a search result.">
          <div className="space-y-2">
            {sources.map((source, index) => (
              <div
                key={index}
                className="flex items-center gap-2 rounded-xl border border-hairline bg-field px-3"
              >
                <select
                  value={source.kind}
                  onChange={(e) => updateSource(index, { kind: e.target.value as SourceKind })}
                  className="tap-target w-[104px] shrink-0 bg-transparent py-2 text-[13px] text-ink-dim"
                  aria-label={`Source ${index + 1} type`}
                >
                  {SOURCE_KINDS.map((kind) => (
                    <option key={kind.value} value={kind.value}>
                      {kind.label}
                    </option>
                  ))}
                </select>
                <span className="h-5 w-px shrink-0 bg-hairline" />
                <input
                  value={source.reference}
                  onChange={(e) => updateSource(index, { reference: e.target.value })}
                  placeholder="Title, author, name, URL…"
                  className="tap-target min-w-0 flex-1 bg-transparent py-2 text-[14px]"
                  aria-label={`Source ${index + 1} reference`}
                />
                {sources.length > MIN_SOURCES && (
                  <button
                    type="button"
                    onClick={() => setSources((c) => c.filter((_, i) => i !== index))}
                    className="tap-target -mr-1 grid place-items-center px-1 text-ink-faint"
                    aria-label={`Remove source ${index + 1}`}
                  >
                    <svg viewBox="0 0 24 24" fill="none" strokeWidth={1.8} className="size-4 stroke-current">
                      <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                    </svg>
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => setSources((c) => [...c, { kind: 'other', reference: '' }])}
              className="tap-target w-full rounded-xl border border-dashed border-hairline text-[13px] text-ink-faint"
            >
              Add another source
            </button>
          </div>
        </Field>
      </div>

      <footer
        className="shrink-0 border-t border-hairline bg-canvas/90 px-5 pt-3 backdrop-blur-xl"
        style={{ paddingBottom: 'calc(var(--safe-bottom) + 0.75rem)' }}
      >
        <ul className="mb-3 space-y-1.5">
          {checks.map((check) => (
            <li key={check.label} className="flex items-center gap-2.5 text-[12px]">
              <span
                className="grid size-4 shrink-0 place-items-center rounded-full border transition-colors duration-200"
                style={{
                  borderColor: check.done ? 'var(--color-glow-soft)' : 'var(--color-hairline)',
                  backgroundColor: check.done ? 'var(--color-glow-soft)' : 'transparent',
                }}
              >
                {check.done && (
                  <svg viewBox="0 0 24 24" fill="none" strokeWidth={3.2} className="size-2.5 stroke-canvas">
                    <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
              <span className={check.done ? 'text-ink-dim' : 'text-ink-faint'}>{check.label}</span>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={save}
          disabled={!ready || saving}
          className={`h-[52px] w-full rounded-2xl text-[16px] font-semibold transition-all duration-200 active:scale-[0.985] ${
            ready ? 'glow-ring bg-raised text-ink' : 'bg-raised text-ink-faint'
          }`}
        >
          {saving ? 'Saving…' : ready ? 'Save to my web' : 'Keep going'}
        </button>
      </footer>

      <AnimatePresence>
        {pasteNotice && (
          <motion.div
            className="pointer-events-none fixed inset-x-6 z-60 rounded-2xl border border-hairline bg-raised px-4 py-3 text-center text-[13px] leading-relaxed text-ink-dim shadow-xl"
            style={{ bottom: 'calc(var(--safe-bottom) + 190px)' }}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
          >
            Pasting is off here — typing it out is the part that sticks.
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint: string
  children: React.ReactNode
}) {
  return (
    <section className="mt-7">
      <h2 className="font-display text-[19px] leading-tight">{label}</h2>
      <p className="mt-1 mb-3 text-[12.5px] leading-relaxed text-ink-faint">{hint}</p>
      {children}
    </section>
  )
}

function AutoTextarea({
  value,
  onChange,
  onPaste,
  placeholder,
  minRows,
}: {
  value: string
  onChange: (value: string) => void
  onPaste: (event: React.ClipboardEvent) => void
  placeholder: string
  minRows: number
}) {
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    // Collapse first so the box can shrink as well as grow.
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [value])

  return (
    <textarea
      ref={ref}
      value={value}
      rows={minRows}
      onChange={(e) => onChange(e.target.value)}
      onPaste={onPaste}
      onDrop={(e) => e.preventDefault()}
      placeholder={placeholder}
      spellCheck
      className="w-full resize-none rounded-2xl border border-hairline bg-field px-4 py-3.5 text-[15px] leading-relaxed"
    />
  )
}
