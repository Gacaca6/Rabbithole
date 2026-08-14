import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'framer-motion'
import { TabBar, type Tab } from '@/components/TabBar'
import { InstallCoach } from '@/components/InstallCoach'
import { Splash } from '@/components/Splash'
import { WheelScreen, type Landing } from '@/screens/WheelScreen'
import { countSpinsToday, dayNumber, getProfile, markOnboarded, updateSettings } from '@/db/profile'
import { getTotals, type Totals } from '@/db/sessions'
import { countDueReviews } from '@/db/reviews'
import { requestPersistentStorage } from '@/lib/platform'
import { applyTheme, watchSystemTheme, type ThemePreference } from '@/lib/theme'
import { chime, setSoundEnabled, unlockAudio } from '@/lib/audio'
import type { Profile } from '@/db/schema'

/*
 * Everything except the wheel is loaded on demand. The first paint on a slow
 * connection only has to fetch the home screen — the graph renderer, the
 * editor and the onboarding art arrive when they are actually needed, and the
 * service worker has them cached before then in practice.
 */
const OnboardingScreen = lazy(() =>
  import('@/screens/OnboardingScreen').then((m) => ({ default: m.OnboardingScreen })),
)
const HuntScreen = lazy(() => import('@/screens/HuntScreen').then((m) => ({ default: m.HuntScreen })))
const CaptureScreen = lazy(() =>
  import('@/screens/CaptureScreen').then((m) => ({ default: m.CaptureScreen })),
)
const RecallScreen = lazy(() =>
  import('@/screens/RecallScreen').then((m) => ({ default: m.RecallScreen })),
)
const NotesScreen = lazy(() => import('@/screens/NotesScreen').then((m) => ({ default: m.NotesScreen })))
const ConstellationScreen = lazy(() =>
  import('@/screens/ConstellationScreen').then((m) => ({ default: m.ConstellationScreen })),
)
const ProfileScreen = lazy(() =>
  import('@/screens/ProfileScreen').then((m) => ({ default: m.ProfileScreen })),
)

const EMPTY_TOTALS: Totals = { completed: 0, domains: 0, words: 0, consolidated: 0, huntMs: 0 }

/**
 * Just long enough for the splash rings and title to finish arriving (~1.2s).
 * The native launch screen before this is blank, so every millisecond here is
 * one the user spends looking at nothing.
 */
const SPLASH_MS = 1250

/** Must match the CSS transition duration in Splash. */
const SPLASH_FADE_MS = 450

type Phase =
  | { kind: 'idle' }
  | { kind: 'hunt' }
  | { kind: 'capture'; startedAt: number; plannedMs: number }

export default function App() {
  const [tab, setTab] = useState<Tab>('spin')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [landing, setLanding] = useState<Landing | null>(null)
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const [toast, setToast] = useState<string | null>(null)
  const [minSplashElapsed, setMinSplashElapsed] = useState(false)
  const [splashGone, setSplashGone] = useState(false)

  const totals = useLiveQuery(() => getTotals(), [], EMPTY_TOTALS)
  const dueCount = useLiveQuery(() => countDueReviews(), [], 0)
  const spinsToday = useLiveQuery(() => countSpinsToday(), [], 0)

  useEffect(() => {
    void (async () => {
      const loaded = await getProfile()
      applyTheme(loaded.settings.theme)
      setSoundEnabled(loaded.settings.sound)
      setProfile(loaded)
    })()
    void requestPersistentStorage()
    const timer = setTimeout(() => setMinSplashElapsed(true), SPLASH_MS)
    return () => clearTimeout(timer)
  }, [])

  // Only relevant while the preference is 'system' — a user who has explicitly
  // chosen dark or light should not have the OS override them at sunset.
  useEffect(() => {
    if (profile?.settings.theme !== 'system') return
    return watchSystemTheme(() => applyTheme('system'))
  }, [profile?.settings.theme])

  const changeTheme = useCallback(async (theme: ThemePreference) => {
    applyTheme(theme)
    setProfile(await updateSettings({ theme }))
  }, [])

  const changeSetting = useCallback(async (patch: { sound?: boolean; dailyLimit?: number }) => {
    if (patch.sound !== undefined) {
      setSoundEnabled(patch.sound)
      if (patch.sound) unlockAudio()
    }
    setProfile(await updateSettings(patch))
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3600)
    return () => clearTimeout(timer)
  }, [toast])

  // Unmount the splash a fixed time after the fade starts.
  useEffect(() => {
    if (!profile || !minSplashElapsed) return
    const timer = setTimeout(() => setSplashGone(true), SPLASH_FADE_MS)
    return () => clearTimeout(timer)
  }, [profile, minSplashElapsed])

  const onSaved = useCallback(async () => {
    setPhase({ kind: 'idle' })
    setLanding(null)
    setProfile(await getProfile())
    chime()
    setToast('Saved. You’ll be asked to recall it tomorrow.')
  }, [])

  const abandon = useCallback(() => {
    setPhase({ kind: 'idle' })
    setLanding(null)
  }, [])

  // Stable identity: the hunt screen's automatic hand-off keys a timeout off
  // this, and a callback that changed every render would keep resetting it.
  const startCapture = useCallback((startedAt: number, plannedMs: number) => {
    setPhase({ kind: 'capture', startedAt, plannedMs })
  }, [])

  const showSplash = !profile || !minSplashElapsed
  const needsOnboarding = Boolean(profile) && !profile!.onboardedAt

  return (
    <>
      {profile && !needsOnboarding && (
        <>
          <main className="h-full">
            {tab === 'spin' && (
              <WheelScreen
                dayNumber={dayNumber(profile)}
                landing={landing}
                dueCount={dueCount}
                spinsToday={spinsToday}
                dailyLimit={profile.settings.dailyLimit}
                onLanding={setLanding}
                onStartHunt={() => setPhase({ kind: 'hunt' })}
                onGoToRecall={() => setTab('recall')}
              />
            )}
            <Suspense fallback={<ScreenFallback />}>
              {tab === 'recall' && <RecallScreen />}
              {tab === 'notes' && <NotesScreen />}
              {tab === 'web' && <ConstellationScreen />}
              {tab === 'you' && (
                <ProfileScreen
                  profile={profile}
                  totals={totals}
                  onThemeChange={changeTheme}
                  onSettingChange={changeSetting}
                />
              )}
            </Suspense>
          </main>

          <TabBar active={tab} onChange={setTab} dueCount={dueCount} />
          <InstallCoach earned={totals.completed > 0} />
        </>
      )}

      {/*
        These two are deliberately NOT wrapped in AnimatePresence.

        AnimatePresence keeps a child mounted until its exit animation
        finishes, and those animations are driven by requestAnimationFrame —
        which iOS stops dead the moment the app is backgrounded or the screen
        locks. That is precisely when these screens change hands: the hunt
        timer runs out while the user is away researching. A frozen exit meant
        the sheet never unmounted and the only way out was force-quitting the
        app.

        Entry is still animated (initial/animate need no presence tracking).
        Only the exit is given up, so leaving is now a plain React unmount that
        cannot stall.
      */}
      <Suspense fallback={null}>
        {phase.kind === 'hunt' && landing && (
          <HuntScreen
            key={`hunt-${landing.spinId}`}
            topic={landing.topic}
            onWrite={startCapture}
            onAbandon={abandon}
          />
        )}
        {phase.kind === 'capture' && landing && (
          <CaptureScreen
            key={`capture-${landing.spinId}`}
            topic={landing.topic}
            spinId={landing.spinId}
            startedAt={phase.startedAt}
            plannedMs={phase.plannedMs}
            onClose={abandon}
            onSaved={onSaved}
          />
        )}
      </Suspense>

      <AnimatePresence>
        {toast && (
          <motion.div
            className="pointer-events-none fixed inset-x-5 z-40 rounded-2xl border border-hairline bg-raised px-4 py-3 text-center text-[13px] text-ink-dim shadow-xl"
            style={{ bottom: 'calc(var(--tabbar-total) + 12px)' }}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {!showSplash && needsOnboarding && (
        <Suspense fallback={null}>
          <OnboardingScreen
            onDone={async () => {
              unlockAudio()
              setProfile(await markOnboarded())
            }}
          />
        </Suspense>
      )}

      {/*
        Removal is driven by a timeout, not by the fade reporting that it
        finished. At z-100 this covers the whole app, so it must come down even
        if the device never paints the animation.
      */}
      {!splashGone && <Splash leaving={!showSplash} />}
    </>
  )
}

function ScreenFallback() {
  return (
    <div className="grid h-full place-items-center">
      <div className="size-2 animate-pulse rounded-full bg-glow-soft" />
    </div>
  )
}
