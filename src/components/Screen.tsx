import type { ReactNode } from 'react'

interface ScreenProps {
  title?: string
  subtitle?: string
  children: ReactNode
  /** Set false on immersive screens (the wheel) that own their full height. */
  scroll?: boolean
}

export function Screen({ title, subtitle, children, scroll = true }: ScreenProps) {
  return (
    <div className="relative z-10 flex h-full flex-col">
      {title && (
        <header className="pt-safe shrink-0 px-6">
          <div className="pb-2">
            <h1 className="font-display text-[28px] leading-tight tracking-tight">{title}</h1>
            {subtitle && <p className="mt-1 text-[13px] text-ink-faint">{subtitle}</p>}
          </div>
        </header>
      )}

      <div
        {...(scroll ? { 'data-scroll': true } : {})}
        className={`min-h-0 flex-1 px-6 pb-tabbar ${scroll ? '' : 'overflow-hidden'}`}
      >
        {children}
      </div>
    </div>
  )
}
