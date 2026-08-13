import { useRef, useState } from 'react'
import { Screen } from '@/components/Screen'
import { DOMAINS } from '@/data/domains'
import { isStandalone } from '@/lib/platform'
import type { ThemePreference } from '@/lib/theme'
import { downloadBackup, importBackup } from '@/db/backup'
import type { Profile } from '@/db/schema'
import type { Totals } from '@/db/sessions'

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
]

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="rounded-2xl border border-hairline bg-surface px-4 py-3.5">
      <div className="numeric font-display text-[25px] leading-none">{value}</div>
      <div className="mt-1.5 text-[11.5px] text-ink-faint">{label}</div>
    </div>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-2.5 text-[11px] font-semibold tracking-[0.16em] text-ink-faint uppercase">
      {children}
    </h2>
  )
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center gap-3 px-4 py-3 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[14px]">{label}</span>
        <span className="mt-0.5 block text-[12px] leading-relaxed text-ink-faint">{hint}</span>
      </span>
      <span
        className="relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors duration-200"
        style={{ backgroundColor: checked ? 'var(--color-glow)' : 'var(--color-hairline)' }}
      >
        <span
          className="absolute top-[3px] size-6 rounded-full bg-white transition-transform duration-200"
          style={{ transform: `translateX(${checked ? 23 : 3}px)` }}
        />
      </span>
    </button>
  )
}

interface ProfileScreenProps {
  profile: Profile
  totals: Totals
  onThemeChange: (theme: ThemePreference) => void
  onSettingChange: (patch: { sound?: boolean; dailyLimit?: number }) => void
}

export function ProfileScreen({
  profile,
  totals,
  onThemeChange,
  onSettingChange,
}: ProfileScreenProps) {
  const installed = isStandalone()
  const theme = profile.settings.theme
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<string | null>(null)

  const huntMinutes = Math.round(totals.huntMs / 60_000)

  async function onImportFile(file: File) {
    try {
      const result = await importBackup(await file.text())
      setMessage(`Merged ${result.sessions} notes and ${result.reviews} reviews.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'That file could not be read.')
    }
  }

  return (
    <Screen title="You" subtitle="Nothing here leaves your phone.">
      <div className="space-y-7 pt-1">
        <div className="grid grid-cols-2 gap-2.5">
          <Stat value={profile.streak} label="day streak" />
          <Stat value={profile.longestStreak} label="longest streak" />
          <Stat value={totals.completed} label="topics written up" />
          <Stat value={totals.consolidated} label="consolidated" />
          <Stat value={`${totals.domains}/${DOMAINS.length}`} label="domains explored" />
          <Stat
            value={huntMinutes >= 60 ? `${Math.round(huntMinutes / 60)}h` : `${huntMinutes}m`}
            label="spent hunting"
          />
        </div>

        <section>
          <SectionTitle>Appearance</SectionTitle>
          <div
            role="radiogroup"
            aria-label="Theme"
            className="flex gap-1 rounded-2xl border border-hairline bg-sunken p-1"
          >
            {THEME_OPTIONS.map((option) => {
              const active = theme === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onThemeChange(option.value)}
                  className={`tap-target flex-1 rounded-xl text-[13.5px] font-medium transition-colors duration-200 ${
                    active ? 'bg-selected text-ink shadow-sm' : 'text-ink-faint'
                  }`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </section>

        <section>
          <SectionTitle>The ritual</SectionTitle>
          <div className="overflow-hidden rounded-2xl border border-hairline bg-surface">
            <Toggle
              label="One spin a day"
              hint="Scarcity is what makes a topic feel worth the effort."
              checked={profile.settings.dailyLimit > 0}
              onChange={(value) => onSettingChange({ dailyLimit: value ? 1 : 0 })}
            />
            <div className="border-t border-hairline">
              <Toggle
                label="Sound"
                hint="The wheel's ticks and the landing. iPhone has no vibration for web apps, so sound is the only feedback there is."
                checked={profile.settings.sound}
                onChange={(value) => onSettingChange({ sound: value })}
              />
            </div>
          </div>
        </section>

        <section>
          <SectionTitle>Domains</SectionTitle>
          <ul className="overflow-hidden rounded-2xl border border-hairline bg-surface">
            {DOMAINS.map((domain, index) => (
              <li
                key={domain.id}
                className={`flex items-center gap-3 px-4 py-3 ${
                  index > 0 ? 'border-t border-hairline' : ''
                }`}
              >
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: `var(--ink-${domain.id})` }}
                />
                <span className="text-[14px]">{domain.label}</span>
                <span className="ml-auto text-right text-[12.5px] text-ink-faint">
                  {domain.tagline}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <SectionTitle>Your data</SectionTitle>
          <div className="rounded-2xl border border-hairline bg-surface px-4 py-3.5">
            <p className="text-[13.5px] leading-relaxed text-ink-dim">
              {installed
                ? 'Installed to your Home Screen, so your notes are durable. An export is still worth keeping if you ever change phone.'
                : 'Running in a browser tab. Safari may clear your data after about a week of inactivity — add Rabbit Hole to your Home Screen, and keep an export somewhere safe.'}
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => void downloadBackup()}
                className="tap-target flex-1 rounded-xl bg-raised text-[14px] font-medium"
              >
                Export
              </button>
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="tap-target flex-1 rounded-xl border border-hairline text-[14px] text-ink-dim"
              >
                Import
              </button>
            </div>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void onImportFile(file)
                event.target.value = ''
              }}
            />
            <p className="mt-2.5 text-[12px] leading-relaxed text-ink-faint">
              Importing merges — it adds anything missing and never deletes what you already have.
            </p>
            {message && <p className="mt-2 text-[12.5px] text-ink-dim">{message}</p>}
          </div>
        </section>
      </div>
    </Screen>
  )
}
