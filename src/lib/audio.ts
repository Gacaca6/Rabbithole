/**
 * Sound is not decoration here — it is the only feedback channel the wheel
 * has. iOS Safari has no Vibration API, so where an Android build would use a
 * haptic tick per sector, we synthesise one.
 *
 * Everything is generated with oscillators rather than loaded from files:
 * zero bytes over the network, and it works offline on first launch.
 */

let context: AudioContext | null = null
let master: GainNode | null = null
let enabled = true

/** Must be called from inside a user gesture — iOS refuses to start audio otherwise. */
export function unlockAudio(): void {
  if (context) {
    if (context.state === 'suspended') void context.resume()
    return
  }
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return
  try {
    context = new Ctor()
    master = context.createGain()
    master.gain.value = 0.5
    master.connect(context.destination)
  } catch {
    context = null
  }
}

export function setSoundEnabled(value: boolean): void {
  enabled = value
}

function canPlay(): boolean {
  return enabled && context !== null && master !== null && context.state === 'running'
}

/** A short filtered click. `strength` 0..1 scales volume and brightness. */
export function tick(strength = 1): void {
  if (!canPlay() || !context || !master) return
  const now = context.currentTime
  const osc = context.createOscillator()
  const gain = context.createGain()
  const filter = context.createBiquadFilter()

  filter.type = 'bandpass'
  filter.frequency.value = 1800 + strength * 900
  filter.Q.value = 1.4

  osc.type = 'square'
  osc.frequency.value = 220

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.05 + strength * 0.09, now + 0.002)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035)

  osc.connect(filter)
  filter.connect(gain)
  gain.connect(master)
  osc.start(now)
  osc.stop(now + 0.05)
}

/** The soft landing thud when the wheel settles. */
export function thud(): void {
  if (!canPlay() || !context || !master) return
  const now = context.currentTime
  const osc = context.createOscillator()
  const gain = context.createGain()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(180, now)
  osc.frequency.exponentialRampToValueAtTime(70, now + 0.22)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.2, now + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32)

  osc.connect(gain)
  gain.connect(master)
  osc.start(now)
  osc.stop(now + 0.34)
}

/** Two rising notes, used when a note is saved or a recall is graded. */
export function chime(): void {
  if (!canPlay() || !context || !master) return
  const now = context.currentTime
  ;[523.25, 783.99].forEach((frequency, index) => {
    const osc = context!.createOscillator()
    const gain = context!.createGain()
    const at = now + index * 0.09

    osc.type = 'sine'
    osc.frequency.value = frequency

    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.12, at + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.42)

    osc.connect(gain)
    gain.connect(master!)
    osc.start(at)
    osc.stop(at + 0.44)
  })
}
