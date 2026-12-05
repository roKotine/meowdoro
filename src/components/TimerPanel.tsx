import type { ReactNode } from 'react'
import { BREAK_MINUTES, FOCUS_OPTIONS, usePomodoro } from '../features/timer/usePomodoro'
import { coinRateForMinute, rewardForFocusedMs } from '../core/rewards'
import { elapsedMs, formatClock, remainingMs } from '../core/timer'

type Pomodoro = ReturnType<typeof usePomodoro>

export function TimerPanel({ pomo }: { pomo: Pomodoro }) {
  const { timer, now, focusMinutes, lastReward } = pomo
  const isFocus = timer.mode === 'focus'
  const idle = timer.status === 'idle'
  const elapsed = elapsedMs(timer, now)
  const pending = isFocus ? rewardForFocusedMs(elapsed) : null
  const currentRate = coinRateForMinute(Math.floor(elapsed / 60_000) + 1)

  return (
    <section className="w-full max-w-sm rounded-2xl border-4 border-amber-900/80 bg-amber-50 p-5 shadow-[6px_6px_0_rgba(120,53,15,0.6)]">
      <div className="mb-4 flex gap-2">
        {(['focus', 'break'] as const).map((m) => (
          <button
            key={m}
            onClick={() => pomo.switchMode(m)}
            disabled={!idle}
            className={`flex-1 rounded-lg px-3 py-1 font-bold capitalize transition disabled:cursor-not-allowed ${
              timer.mode === m ? 'bg-amber-700 text-amber-50' : 'bg-amber-200 text-amber-900 hover:bg-amber-300'
            }`}
          >
            {m === 'focus' ? 'Focus' : `Break (${BREAK_MINUTES}m)`}
          </button>
        ))}
      </div>

      <p className="text-center font-mono text-6xl font-bold tracking-wider text-amber-950 tabular-nums">
        {formatClock(remainingMs(timer, now))}
      </p>

      {isFocus && idle && (
        <div className="mt-4 flex justify-center gap-2">
          {FOCUS_OPTIONS.map((m) => (
            <button
              key={m}
              onClick={() => pomo.chooseFocusMinutes(m)}
              className={`rounded-md px-2 py-1 text-sm font-semibold ${
                focusMinutes === m ? 'bg-amber-700 text-amber-50' : 'bg-amber-200 text-amber-900 hover:bg-amber-300'
              }`}
            >
              {m}m
            </button>
          ))}
        </div>
      )}

      {isFocus && !idle && pending && (
        <p className="mt-3 text-center text-sm text-amber-900">
          Rate: <b>{currentRate}</b> 🪙/min · Earned so far: <b>{pending.coins}</b> 🪙 · <b>{pending.xp}</b> XP
        </p>
      )}

      <div className="mt-5 flex justify-center gap-3">
        {idle && (
          <Btn onClick={pomo.start} disabled={pomo.busy}>
            {isFocus ? 'Start focus' : 'Start break'}
          </Btn>
        )}
        {timer.status === 'running' && (
          <Btn onClick={pomo.pause} disabled={pomo.busy}>
            Pause
          </Btn>
        )}
        {timer.status === 'paused' && (
          <Btn onClick={pomo.resume} disabled={pomo.busy}>
            Resume
          </Btn>
        )}
        {!idle && (
          <Btn onClick={pomo.stop} disabled={pomo.busy} variant="ghost">
            Stop
          </Btn>
        )}
      </div>

      {pomo.error && (
        <p className="mt-3 text-center text-sm text-red-700" role="alert">
          {pomo.error}
        </p>
      )}

      {lastReward && idle && (
        <p className="mt-4 rounded-lg bg-amber-200 p-2 text-center text-sm text-amber-950">
          {lastReward.minutes > 0
            ? `Nice work! +${lastReward.coins} MeowCoins, +${lastReward.xp} XP (${lastReward.minutes} min)`
            : 'Session ended before a full minute, so no rewards this time.'}
        </p>
      )}
    </section>
  )
}

function Btn({
  children,
  onClick,
  disabled = false,
  variant = 'solid',
}: {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  variant?: 'solid' | 'ghost'
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`disabled:cursor-wait disabled:opacity-60 ${
        variant === 'solid'
          ? 'rounded-xl bg-amber-700 px-5 py-2 font-bold text-amber-50 shadow-[3px_3px_0_rgba(69,26,3,0.7)] hover:bg-amber-800 active:translate-y-0.5'
          : 'rounded-xl border-2 border-amber-700 px-5 py-2 font-bold text-amber-800 hover:bg-amber-100'
      }`}
    >
      {children}
    </button>
  )
}
