export type ThemePreference = 'system' | 'dark' | 'light'
export type ResolvedTheme = 'dark' | 'light'

/** Mirrored in localStorage purely so the boot script can apply the theme
 *  synchronously. Dexie remains the source of truth. */
export const THEME_STORAGE_KEY = 'rh:theme'

const CANVAS: Record<ResolvedTheme, string> = {
  dark: '#000000',
  light: '#FFFFFF',
}

export function systemTheme(): ResolvedTheme {
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  return preference === 'system' ? systemTheme() : preference
}

export function applyTheme(preference: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(preference)
  document.documentElement.dataset.theme = resolved
  localStorage.setItem(THEME_STORAGE_KEY, preference)

  // Keep the iOS status bar and the browser chrome in step with the canvas.
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', CANVAS[resolved])

  return resolved
}

/** Fires only while the preference is 'system'. Returns an unsubscribe fn. */
export function watchSystemTheme(onChange: (theme: ResolvedTheme) => void): () => void {
  const query = window.matchMedia('(prefers-color-scheme: light)')
  const handler = (event: MediaQueryListEvent) => onChange(event.matches ? 'light' : 'dark')
  query.addEventListener('change', handler)
  return () => query.removeEventListener('change', handler)
}
