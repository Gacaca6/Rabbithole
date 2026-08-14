import { motion } from 'framer-motion'
import { Logo } from './Logo'

/**
 * Shown while the profile loads. iOS only paints a native launch image when a
 * matching apple-touch-startup-image exists for that exact device, so this
 * covers every device and every browser — and it costs nothing to download,
 * which matters on a slow connection.
 */
export function Splash({ leaving = false }: { leaving?: boolean }) {
  return (
    <div
      /*
       * The fade-out is a plain CSS transition, and App unmounts this on a
       * timeout rather than when the animation reports finishing. A
       * Framer exit would need AnimatePresence, which keeps the child mounted
       * until requestAnimationFrame completes the animation — and iOS stops
       * rAF whenever the app is backgrounded. A splash that outlives its
       * animation covers the entire app at z-100.
       */
      className="fixed inset-0 z-[100] grid place-items-center bg-canvas transition-opacity duration-[450ms] ease-out"
      style={{ opacity: leaving ? 0 : 1, pointerEvents: leaving ? 'none' : undefined }}
    >
      <div className="flex flex-col items-center">
        <div className="relative">
          <div
            aria-hidden
            className="absolute inset-[-40%] rounded-full blur-3xl"
            style={{
              opacity: 'var(--glow-strength)',
              background:
                'radial-gradient(circle, color-mix(in oklab, var(--color-glow) 70%, transparent), transparent 68%)',
            }}
          />
          <Logo animate className="relative size-[132px]" />
        </div>

        <motion.h1
          className="mt-7 font-display text-[26px] tracking-tight"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.42, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          Rabbit Hole
        </motion.h1>

        <motion.p
          className="mt-1.5 text-[13px] text-ink-faint"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.62, duration: 0.5 }}
        >
          Go find out yourself.
        </motion.p>
      </div>
    </div>
  )
}
