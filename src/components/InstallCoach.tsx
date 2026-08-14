import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { isIOS, isStandalone, requestPersistentStorage } from '@/lib/platform'
import { markInstalled } from '@/db/profile'

const DISMISS_KEY = 'rh:install-coach-dismissed'

/**
 * Safari has no `beforeinstallprompt`, so installation has to be taught rather
 * than triggered. We only ask after the user has completed something — asking
 * a stranger to install an app they haven't used yet is how banners get ignored.
 */
export function InstallCoach({ earned }: { earned: boolean }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!earned) return
    if (isStandalone()) {
      void markInstalled()
      void requestPersistentStorage()
      return
    }
    if (localStorage.getItem(DISMISS_KEY)) return
    const t = setTimeout(() => setOpen(true), 900)
    return () => clearTimeout(t)
  }, [earned])

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, '1')
    setOpen(false)
  }

  const ios = isIOS()

  if (!open) return null

  /*
   * Dismissal is a plain unmount rather than an AnimatePresence exit. This
   * backdrop covers the whole screen, and AnimatePresence holds a child
   * mounted until its exit animation finishes — which never happens while iOS
   * has requestAnimationFrame stopped. A coach card that outlives its own
   * dismissal would block every tap in the app.
   */
  return (
    <>
      <motion.div
            className="fixed inset-0 z-40 bg-canvas/70 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={dismiss}
          />
          <motion.div
            role="dialog"
            aria-label="Add Rabbit Hole to your Home Screen"
            className="fixed inset-x-3 bottom-3 z-50 overflow-hidden rounded-[26px] border border-hairline bg-surface"
            style={{ paddingBottom: 'var(--safe-bottom)' }}
            initial={{ y: '110%' }}
            animate={{ y: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
          >
            <div className="px-6 pt-6 pb-5">
              <h2 className="font-display text-[22px] leading-snug">Keep your web safe</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-dim">
                {ios
                  ? 'Safari clears data for sites you haven’t opened in a week. Adding Rabbit Hole to your Home Screen makes your constellation permanent — and lets it remind you when a topic is due.'
                  : 'Installing Rabbit Hole makes your constellation permanent and lets it remind you when a topic is due for review.'}
              </p>

              {ios && (
                <ol className="mt-5 space-y-3">
                  {[
                    { n: '1', text: 'Tap the Share button in Safari', icon: <ShareIcon /> },
                    { n: '2', text: 'Choose “Add to Home Screen”', icon: <PlusSquareIcon /> },
                    { n: '3', text: 'Open Rabbit Hole from your Home Screen', icon: null },
                  ].map((step) => (
                    <li key={step.n} className="flex items-center gap-3">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full border border-hairline text-[12px] text-ink-dim">
                        {step.n}
                      </span>
                      <span className="flex items-center gap-2 text-[14px] text-ink">
                        {step.text}
                        {step.icon}
                      </span>
                    </li>
                  ))}
                </ol>
              )}

              <button
                type="button"
                onClick={dismiss}
                className="mt-6 h-12 w-full rounded-2xl bg-raised text-[15px] font-medium text-ink-dim active:scale-[0.99]"
              >
                Not now
              </button>
            </div>
      </motion.div>
    </>
  )
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="size-[18px] stroke-glow-soft" strokeWidth={1.7}>
      <path d="M12 3v12M12 3 8.5 6.5M12 3l3.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" strokeLinecap="round" />
    </svg>
  )
}

function PlusSquareIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="size-[18px] stroke-glow-soft" strokeWidth={1.7}>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M12 8.5v7M8.5 12h7" strokeLinecap="round" />
    </svg>
  )
}
