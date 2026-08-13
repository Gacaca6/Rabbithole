/**
 * Platform facts we design around. Everything here is about iOS Safari
 * limitations that cannot be feature-detected away.
 */

/** True when launched from the Home Screen rather than in a browser tab. */
export function isStandalone(): boolean {
  // iOS exposes navigator.standalone; everyone else uses the media query.
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return iosStandalone || window.matchMedia('(display-mode: standalone)').matches
}

export function isIOS(): boolean {
  const ua = navigator.userAgent
  const isIPhoneOrIPad = /iPad|iPhone|iPod/.test(ua)
  // iPadOS 13+ reports as Macintosh; touch points disambiguate it.
  const isIPadOS = ua.includes('Macintosh') && navigator.maxTouchPoints > 1
  return isIPhoneOrIPad || isIPadOS
}

/** Safari is the only engine on iOS, but this distinguishes it elsewhere. */
export function isSafari(): boolean {
  const ua = navigator.userAgent
  return /^((?!chrome|android|crios|fxios).)*safari/i.test(ua)
}

/**
 * There is no Vibration API on iOS Safari — not gated, not prefixed, absent.
 * Any haptic call must be treated as best-effort with a sound fallback.
 */
export const HAS_VIBRATION = typeof navigator !== 'undefined' && 'vibrate' in navigator

/**
 * Safari evicts IndexedDB from sites that aren't installed after roughly seven
 * days of inactivity. Asking for persistent storage is the only mitigation
 * available to us, and it is granted far more readily once installed.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false
  try {
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

/** Notifications on iOS require the app to be installed AND a user gesture. */
export function canRequestNotifications(): boolean {
  if (!('Notification' in window)) return false
  if (isIOS() && !isStandalone()) return false
  return Notification.permission === 'default'
}
