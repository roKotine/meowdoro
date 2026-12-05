import { CatAvatar } from './components/CatAvatar'
import { PlayerStats } from './components/PlayerStats'
import { TimerPanel } from './components/TimerPanel'
import { usePlayer } from './features/player/usePlayer'
import { usePomodoro } from './features/timer/usePomodoro'

export default function App() {
  const { player, applyReward } = usePlayer()
  const pomo = usePomodoro({ onFocusReward: applyReward })
  const studying = pomo.timer.mode === 'focus' && pomo.timer.status === 'running'

  return (
    <main className="safe-area flex min-h-dvh flex-col items-center gap-6 bg-gradient-to-b from-sky-200 to-amber-100 px-4 py-8">
      <h1 className="text-4xl font-black tracking-tight text-amber-950 drop-shadow-[2px_2px_0_white]">MeowDoro</h1>

      <PlayerStats player={player} />

      <CatAvatar scale={3} className={studying ? 'animate-bob' : ''} />

      <TimerPanel pomo={pomo} />

      <p className="max-w-sm text-center text-xs text-amber-900/70">
        Progress is saved in this browser only for now. Accounts & cloud saves are coming next.
      </p>
    </main>
  )
}
