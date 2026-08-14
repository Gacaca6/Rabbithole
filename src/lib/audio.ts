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

/** Alarm voices booked on the audio clock but not yet played. */
let pendingAlarm: { osc: OscillatorNode; gain: GainNode }[] = []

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

/**
 * The hunt timer alarm: three insistent rising pulses, loud enough to notice
 * from across a room but not startling.
 *
 * `whenSeconds` schedules it on the AudioContext clock rather than via
 * setTimeout. The audio clock keeps running (and stays sample-accurate) even
 * when the main thread is being throttled, which is the difference between an
 * alarm that fires and one that arrives forty seconds late.
 */
export function alarm(whenSeconds = 0): void {
  if (!canPlay() || !context || !master) return
  const start = whenSeconds > 0 ? whenSeconds : context.currentTime
  ;[0, 0.62, 1.24].forEach((offset) => {
    ;[0, 0.16].forEach((step, index) => {
      const osc = context!.createOscillator()
      const gain = context!.createGain()
      const at = start + offset + step

      osc.type = 'triangle'
      osc.frequency.value = index === 0 ? 660 : 990

      gain.gain.setValueAtTime(0.0001, at)
      gain.gain.exponentialRampToValueAtTime(0.28, at + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.34)

      osc.connect(gain)
      gain.connect(master!)
      osc.start(at)
      osc.stop(at + 0.36)

      // Held so the alarm can be called off if the hunt ends early.
      pendingAlarm.push({ osc, gain })
      osc.onended = () => {
        pendingAlarm = pendingAlarm.filter((node) => node.osc !== osc)
      }
    })
  })
}

/** How long a full alarm takes to play out, in ms. */
export const ALARM_MS = 1750

/**
 * Calls off an alarm that was scheduled but has not sounded yet.
 *
 * The alarm is booked on the audio clock the moment the timer starts, so
 * without this a user who finishes early and writes their note up would still
 * get chimed at from a hunt they already completed.
 */
export function cancelAlarm(): void {
  const nodes = pendingAlarm
  pendingAlarm = []
  if (!context) return
  const now = context.currentTime
  for (const { osc, gain } of nodes) {
    try {
      // Silence first: stopping a node that is already mid-pulse would clip.
      gain.gain.cancelScheduledValues(now)
      gain.gain.setValueAtTime(0, now)
      osc.stop(now)
    } catch {
      /* Already stopped — nothing to call off. */
    }
  }
}

/** AudioContext time, for scheduling an alarm a known number of seconds out. */
export function audioTimeIn(seconds: number): number {
  if (!context) return 0
  return context.currentTime + seconds
}

export function audioReady(): boolean {
  return canPlay()
}

/**
 * Builds a genuinely silent WAV of `seconds` length as a blob URL.
 *
 * It has to contain real (zero-valued) samples: a WAV with an empty data
 * chunk ends the instant it starts, and `loop` on a zero-length media element
 * does not keep an audio session open. 8kHz mono is plenty for silence —
 * one second costs 16kB of memory and nothing on the network.
 */
function silentWavUrl(seconds = 1): string {
  const sampleRate = 8000
  const samples = sampleRate * seconds
  const dataBytes = samples * 2
  const buffer = new ArrayBuffer(44 + dataBytes)
  const view = new DataView(buffer)
  const ascii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i))
  }

  ascii(0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  ascii(8, 'WAVE')
  ascii(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM header size
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true) // byte rate
  view.setUint16(32, 2, true) // block align
  view.setUint16(34, 16, true) // bits per sample
  ascii(36, 'data')
  view.setUint32(40, dataBytes, true)
  // Sample data is left as zeros — that is the silence.

  return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }))
}

/*
 * iOS only keeps a page's audio alive in the background while a media element
 * is actually playing. Without this the AudioContext is suspended the instant
 * the user leaves the app — which is exactly when they are off researching and
 * most need the timer to still go off.
 *
 * This is a genuine mitigation, not a guarantee: once the screen locks, iOS
 * can still suspend everything. The hunt screen says so rather than promising
 * an alarm it cannot always deliver.
 */
let keepAlive: HTMLAudioElement | null = null

export function startKeepAlive(): void {
  if (!enabled) return
  if (!keepAlive) {
    keepAlive = new Audio(silentWavUrl(1))
    keepAlive.loop = true
    keepAlive.volume = 0.01
    keepAlive.setAttribute('playsinline', '')
  }
  void keepAlive.play().catch(() => {
    /* Blocked without a gesture; the foreground timer still works. */
  })
}

export function stopKeepAlive(): void {
  if (!keepAlive) return
  keepAlive.pause()
  keepAlive.currentTime = 0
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
