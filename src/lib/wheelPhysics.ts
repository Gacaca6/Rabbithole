export const SECTOR_COUNT = 8
export const SECTOR_DEG = 360 / SECTOR_COUNT

/** Angular velocity below which the wheel starts easing into a sector. */
const SETTLE_BELOW = 42
/** Proportion of velocity retained per second. */
const FRICTION = 0.28
const SNAP_STIFFNESS = 0.14
const SNAP_DONE = 0.06

export type WheelPhase = 'idle' | 'dragging' | 'coasting' | 'snapping'

export interface WheelState {
  angle: number
  velocity: number
  phase: WheelPhase
  /** Sector the wheel is snapping to, once known. */
  target: number | null
}

export function createWheelState(): WheelState {
  return { angle: 0, velocity: 0, phase: 'idle', target: null }
}

/** Pointer position → angle in degrees around the wheel centre. */
export function pointerAngle(cx: number, cy: number, x: number, y: number): number {
  return (Math.atan2(y - cy, x - cx) * 180) / Math.PI
}

/** Shortest signed difference between two angles, in (-180, 180]. */
export function angleDelta(from: number, to: number): number {
  let delta = (to - from) % 360
  if (delta > 180) delta -= 360
  if (delta <= -180) delta += 360
  return delta
}

/** Which sector currently sits under the pointer at the top of the wheel. */
export function sectorAtAngle(angle: number): number {
  const normalised = ((-angle % 360) + 360) % 360
  return Math.round(normalised / SECTOR_DEG) % SECTOR_COUNT
}

/** The nearest angle at which a sector sits exactly under the pointer. */
function nearestSectorAngle(angle: number): number {
  return Math.round(angle / SECTOR_DEG) * SECTOR_DEG
}

/**
 * Advances the wheel by `dt` seconds. Returns true when the wheel has just
 * come to rest, so the caller can resolve a topic exactly once.
 */
export function advance(state: WheelState, dt: number): boolean {
  if (state.phase === 'dragging' || state.phase === 'idle') return false

  if (state.phase === 'coasting') {
    state.angle += state.velocity * dt
    // Exponential decay is frame-rate independent, which matters because iOS
    // throttles rAF to 30fps under thermal load and on low-power mode.
    state.velocity *= Math.pow(FRICTION, dt)

    if (Math.abs(state.velocity) < SETTLE_BELOW) {
      state.phase = 'snapping'
      // Overshoot slightly in the direction of travel so the wheel always
      // eases forwards into its sector rather than jerking backwards.
      const lead = state.angle + Math.sign(state.velocity) * SECTOR_DEG * 0.5
      state.target = nearestSectorAngle(lead)
    }
    return false
  }

  // snapping
  if (state.target === null) {
    state.target = nearestSectorAngle(state.angle)
  }
  const remaining = state.target - state.angle
  if (Math.abs(remaining) < SNAP_DONE) {
    state.angle = state.target
    state.velocity = 0
    state.phase = 'idle'
    return true
  }
  state.angle += remaining * SNAP_STIFFNESS
  return false
}

/** A flick from the Spin button rather than the user's finger. */
export function randomFlick(random: () => number = Math.random): number {
  const magnitude = 900 + random() * 700
  return random() < 0.5 ? magnitude : -magnitude
}

/** Below this a drag-release is treated as a nudge, not a throw. */
export const MIN_THROW = 140

export function boostToMinimum(velocity: number): number {
  if (Math.abs(velocity) >= MIN_THROW) return velocity
  const direction = velocity === 0 ? 1 : Math.sign(velocity)
  return direction * (MIN_THROW + Math.random() * 400)
}
