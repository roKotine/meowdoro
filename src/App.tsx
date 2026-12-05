import { CatAvatar } from './components/CatAvatar'
import { PlayerStats } from './components/PlayerStats'
import { TimerPanel } from './components/TimerPanel'
import { LoginPage } from './features/auth/LoginPage'
import { logout, useAuth } from './features/auth/useAuth'
import { usePlayer } from './features/player/usePlayer'
import { usePomodoro } from './features/timer/usePomodoro'

export default function App() {
  const { session, loading } = useAuth()

  if (loading) {
    return <div className="flex min-h-dvh items-center justify-center bg-amber-100 text-amber-900">Loading…</div>
  }
  if (!session) return <LoginPage />
  // key: remount everything if a different player logs in.
  return <Home key={session.user.id} userId={session.user.id} />
}

function Home({ userId }: { userId: string }) {
  const { profile, error, refresh } = usePlayer(userId)
  const pomo = usePomodoro({ onFocusEnded: refresh })
  const studying = pomo.timer.mode === 'focus' && pomo.timer.status === 'running'

  return (
    <main className="safe-area flex min-h-dvh flex-col items-center gap-6 bg-gradient-to-b from-sky-200 to-amber-100 px-4 py-8">
      <div className="flex w-full max-w-sm items-center justify-between">
        <h1 className="text-4xl font-black tracking-tight text-amber-950 drop-shadow-[2px_2px_0_white]">MeowDoro</h1>
        <button
          onClick={() => void logout()}
          className="rounded-lg border-2 border-amber-800 px-3 py-1 text-sm font-bold text-amber-900 hover:bg-amber-100"
        >
          Log out
        </button>
      </div>

      {profile ? (
        <PlayerStats profile={profile} />
      ) : (
        <p className="text-sm text-amber-900">{error ?? 'Loading your cat…'}</p>
      )}

      <CatAvatar scale={3} className={studying ? 'animate-bob' : ''} />

      <TimerPanel pomo={pomo} />
    </main>
  )
}
