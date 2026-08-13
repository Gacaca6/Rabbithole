/**
 * The mark: concentric rings drifting toward a vanishing point — a tunnel
 * you are falling into. Same geometry as public/icons/icon.svg, so the app
 * icon and the in-app splash are recognisably the same object.
 */
const RINGS = [
  { r: 210, w: 14, color: '#3B3183', opacity: 0.55 },
  { r: 170, w: 12.5, color: '#4B3EA8', opacity: 0.65 },
  { r: 134, w: 11, color: '#5B4CCB', opacity: 0.75 },
  { r: 102, w: 9.5, color: '#6D5DF6', opacity: 0.85 },
  { r: 74, w: 8, color: '#8B7BFF', opacity: 0.9 },
  { r: 50, w: 6.5, color: '#A594FF', opacity: 1 },
  { r: 30, w: 5, color: '#C7BCFF', opacity: 1 },
  { r: 14, w: 4, color: '#EFEBFF', opacity: 1 },
]

const VANISH = { x: 300, y: 296 }
const ORIGIN = { x: 256, y: 256 }

interface LogoProps {
  className?: string
  /** When true, rings fade in one after another. */
  animate?: boolean
}

export function Logo({ className, animate = false }: LogoProps) {
  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden>
      <defs>
        <radialGradient id="logo-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="60%" stopColor="#CFC6FF" />
          <stop offset="100%" stopColor="#7C6BF5" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g fill="none" strokeLinecap="round">
        {RINGS.map((ring, index) => {
          const t = index / (RINGS.length - 1)
          return (
            <circle
              key={ring.r}
              cx={ORIGIN.x + (VANISH.x - ORIGIN.x) * t}
              cy={ORIGIN.y + (VANISH.y - ORIGIN.y) * t}
              r={ring.r}
              stroke={ring.color}
              strokeWidth={ring.w}
              opacity={animate ? 0 : ring.opacity}
              style={
                animate
                  ? {
                      animation: `logo-ring 640ms var(--ease-out-expo) forwards`,
                      animationDelay: `${index * 62}ms`,
                      // Custom property the keyframes read, so each ring
                      // settles at its own final opacity.
                      ['--ring-opacity' as string]: String(ring.opacity),
                      transformOrigin: '50% 50%',
                    }
                  : undefined
              }
            />
          )
        })}
      </g>

      <circle
        cx={VANISH.x}
        cy={VANISH.y}
        r={40}
        fill="url(#logo-core)"
        opacity={animate ? 0 : 0.9}
        style={
          animate
            ? {
                animation: 'logo-core 700ms var(--ease-out-expo) forwards',
                animationDelay: `${RINGS.length * 62}ms`,
              }
            : undefined
        }
      />
    </svg>
  )
}
