import type { ReactNode } from 'react'

export type Tab = 'spin' | 'recall' | 'notes' | 'web' | 'you'

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  {
    id: 'spin',
    label: 'Spin',
    icon: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 3.5v8.5l6 4" />
      </>
    ),
  },
  {
    id: 'recall',
    label: 'Recall',
    icon: (
      <>
        <path d="M20 12a8 8 0 1 1-2.3-5.6" />
        <path d="M20 4v4h-4" />
      </>
    ),
  },
  {
    id: 'notes',
    label: 'Notes',
    icon: (
      <>
        <rect x="5" y="3.5" width="14" height="17" rx="3" />
        <path d="M8.75 8.5h6.5M8.75 12h6.5M8.75 15.5h4" />
      </>
    ),
  },
  {
    id: 'web',
    label: 'Web',
    icon: (
      <>
        <circle cx="6" cy="7" r="2.2" />
        <circle cx="18" cy="9" r="2.2" />
        <circle cx="11" cy="17" r="2.2" />
        <path d="M7.9 8.1 9.9 15M8 7.6l7.9 1M16.6 11l-4 4.4" />
      </>
    ),
  },
  {
    id: 'you',
    label: 'You',
    icon: (
      <>
        <circle cx="12" cy="8" r="3.6" />
        <path d="M4.8 20a7.2 7.2 0 0 1 14.4 0" />
      </>
    ),
  },
]

interface TabBarProps {
  active: Tab
  onChange: (tab: Tab) => void
  /** Unanswered reviews that have come due. Badged on the Recall tab. */
  dueCount?: number
}

export function TabBar({ active, onChange, dueCount = 0 }: TabBarProps) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-canvas/85 backdrop-blur-xl"
      style={{ paddingBottom: 'var(--tabbar-safe)' }}
    >
      <ul className="flex h-[var(--tabbar-height)] items-stretch">
        {TABS.map((tab) => {
          const isActive = tab.id === active
          const badge = tab.id === 'recall' ? dueCount : 0
          return (
            <li key={tab.id} className="flex-1">
              <button
                type="button"
                onClick={() => onChange(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={badge > 0 ? `${tab.label}, ${badge} due` : tab.label}
                className="flex h-full w-full flex-col items-center justify-center gap-1"
              >
                <span className="relative">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-[21px] transition-colors duration-200"
                    style={{ stroke: isActive ? 'var(--color-ink)' : 'var(--color-ink-faint)' }}
                  >
                    {tab.icon}
                  </svg>
                  {badge > 0 && (
                    <span className="numeric absolute -top-1 -right-2 grid h-[15px] min-w-[15px] place-items-center rounded-full bg-glow-soft px-1 text-[9.5px] font-bold text-canvas">
                      {badge > 9 ? '9+' : badge}
                    </span>
                  )}
                </span>
                <span
                  className="text-[9.5px] tracking-wide transition-colors duration-200"
                  style={{ color: isActive ? 'var(--color-ink)' : 'var(--color-ink-faint)' }}
                >
                  {tab.label}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
