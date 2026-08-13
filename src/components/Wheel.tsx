import type { RefObject } from 'react'
import { DOMAINS } from '@/data/domains'
import { SECTOR_DEG } from '@/lib/wheelPhysics'

const VIEW = 200
const C = VIEW / 2
const R = 94

/** Angle in degrees where 0 points straight up, increasing clockwise. */
function polar(radius: number, deg: number): [number, number] {
  const rad = ((deg - 90) * Math.PI) / 180
  return [C + radius * Math.cos(rad), C + radius * Math.sin(rad)]
}

function sectorPath(index: number): string {
  const mid = index * SECTOR_DEG
  const [x1, y1] = polar(R, mid - SECTOR_DEG / 2)
  const [x2, y2] = polar(R, mid + SECTOR_DEG / 2)
  return `M ${C} ${C} L ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2} Z`
}

interface WheelProps {
  /**
   * The rotating disc. The parent writes `transform` straight onto this each
   * animation frame — routing 60fps physics through React state would drop
   * frames on older iPhones for no benefit.
   */
  discRef: RefObject<SVGSVGElement | null>
  /** Index of the sector to highlight, or null while in motion. */
  selected?: number | null
  onPointerDown?: (event: React.PointerEvent) => void
  onPointerMove?: (event: React.PointerEvent) => void
  onPointerUp?: (event: React.PointerEvent) => void
}

export function Wheel({
  discRef,
  selected = null,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: WheelProps) {
  return (
    <div
      className="relative aspect-square w-full touch-none select-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {/* The one ambient glow left on the canvas — it reads as the wheel
          lighting its surroundings rather than as a background wash. */}
      <div
        aria-hidden
        className="absolute inset-[-16%] rounded-full blur-3xl"
        style={{
          opacity: 'var(--glow-strength)',
          background:
            'radial-gradient(circle, color-mix(in oklab, var(--color-glow) 60%, transparent), transparent 66%)',
        }}
      />

      <svg
        ref={discRef}
        viewBox={`0 0 ${VIEW} ${VIEW}`}
        className="relative h-full w-full drop-shadow-2xl"
        style={{ willChange: 'transform' }}
      >
        <defs>
          {DOMAINS.map((d) => (
            <radialGradient key={d.id} id={`grad-${d.id}`} cx="50%" cy="50%" r="72%">
              <stop offset="20%" stopColor={d.color} stopOpacity="0.5" />
              <stop offset="70%" stopColor={d.color} stopOpacity="0.95" />
              <stop offset="100%" stopColor={d.color} stopOpacity="1" />
            </radialGradient>
          ))}
        </defs>

        {/* Opaque base so sector gradients composite against a known colour
            rather than against whatever sits behind the disc. */}
        <circle cx={C} cy={C} r={R} fill="var(--wheel-base)" />

        {DOMAINS.map((domain, i) => (
          <path
            key={domain.id}
            d={sectorPath(i)}
            fill={`url(#grad-${domain.id})`}
            stroke="var(--color-canvas)"
            strokeWidth={1.2}
            opacity={selected === null || selected === i ? 1 : 0.28}
            style={{ transition: 'opacity 400ms var(--ease-out-expo)' }}
          />
        ))}

        {/* Labels ride with the disc, as they would on a real wheel. Counter-
            rotating them reads as a bug the moment the wheel is in motion. */}
        {DOMAINS.map((domain, i) => {
          const [x, y] = polar(R * 0.66, i * SECTOR_DEG)
          return (
            <text
              key={domain.id}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="pointer-events-none select-none"
              style={{
                fill: '#0B0B13',
                fontSize: 8,
                fontWeight: 700,
                letterSpacing: '0.02em',
                fontFamily: 'var(--font-sans)',
              }}
            >
              {domain.label}
            </text>
          )
        })}
      </svg>

      {/* Hub — outside the rotating SVG so it never spins */}
      <div className="pointer-events-none absolute inset-0 grid place-items-center">
        <div className="glow-ring grid size-[22%] place-items-center rounded-full bg-canvas">
          <div className="size-[26%] rounded-full bg-glow-soft" />
        </div>
      </div>

      {/* Pointer */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center">
        <div
          className="h-4 w-3.5 -translate-y-0.5 bg-ink"
          style={{ clipPath: 'polygon(50% 100%, 0 0, 100% 0)' }}
        />
      </div>
    </div>
  )
}
