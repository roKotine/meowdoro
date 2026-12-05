import { CatCard } from './components/CatCard'
import { TimerCard } from './components/TimerCard'
import { TopBar } from './components/TopBar'
import { LoginPage } from './features/auth/LoginPage'
import { logout, useAuth } from './features/auth/useAuth'
import { usePlayer } from './features/player/usePlayer'
import { useTheme, type Theme } from './features/theme/useTheme'
import { usePomodoro } from './features/timer/usePomodoro'

export default function App() {
  const { session, loading } = useAuth()
  const { theme, toggle } = useTheme()

  if (loading) {
    return <div className="font-pixel flex min-h-dvh items-center justify-center text-xs">LOADING...</div>
  }
  if (!session) return <LoginPage theme={theme} onToggleTheme={toggle} />
  // key: remount everything if a different player logs in.
  return <Home key={session.user.id} userId={session.user.id} theme={theme} onToggleTheme={toggle} />
}

interface HomeProps {
  userId: string
  theme: Theme
  onToggleTheme: () => void
}

function Home({ userId, theme, onToggleTheme }: HomeProps) {
  const { profile, error, refresh } = usePlayer(userId)
  const pomo = usePomodoro({ onFocusEnded: refresh })
  const studying = pomo.timer.mode === 'focus' && pomo.timer.status === 'running'

  return (
    <div className="safe-area mx-auto flex min-h-dvh max-w-5xl flex-col gap-4 px-3 sm:px-4">
      <TopBar theme={theme} onToggleTheme={onToggleTheme} onLogout={() => void logout()} />

      {/* Wireframe layout: cat card (left) + timer (centre).
          The right column (chat, fishtank) and the study group panel are
          added in their own milestones. */}
      <main className="grid items-start gap-4 lg:grid-cols-2">
        <CatCard profile={profile} error={error} studying={studying} />
        <TimerCard pomo={pomo} />
      </main>
    </div>
  )
}
