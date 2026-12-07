import type { ReactNode } from 'react'
import { BREAK_MINUTES, usePomodoro } from '../features/timer/usePomodoro'
import { coinRateForMinute, MAX_COIN_RATE, rewardForFocusedMs } from '../core/rewards'
import {
  elapsedMs,
  FOCUS_MAX_MINUTES,
  FOCUS_MIN_MINUTES,
  FOCUS_STEP_MINUTES,
  formatClock,
  remainingMs,
} from '../core/timer'
import type { ClockSkin } from '../core/skins'
import { AnalogClock } from './AnalogClock'

type Pomodoro = ReturnType<typeof usePomodoro>

/** Centre card from the wireframe: clock, digital display, controls. */
export function TimerCard({ pomo, clockSkin }: { pomo: Pomodoro; clockSkin: ClockSkin }) {
  const { timer, now, focusMinutes, lastReward, busy, error } = pomo
  const isFocus = timer.mode === 'focus'
  const idle = timer.status === 'idle'
  const elapsed = elapsedMs(timer, now)
  const progress = timer.durationMs > 0 ? elapsed / timer.durationMs : 0
  const pending = rewardForFocusedMs(elapsed)
  const rate = coinRateForMinute(Math.floor(elapsed / 60_000) + 1)

  return (
    <section className="pixel-box flex flex-col gap-4 p-4" aria-label="Pomodoro timer">
      {/* Header: title + Focus/Break */}
      <div className="border-line flex items-center justify-between gap-2 border-b-3 pb-3">
        <h2 className="font-pixel text-sm">TIMER</h2>
        <div className="flex gap-1.5" role="group" aria-label="Timer mode">
          {(['focus', 'break'] as const).map((m) => (
            <button
              key={m}
              onClick={() => pomo.switchMode(m)}
              disabled={!idle}
              aria-pressed={timer.mode === m}
              className={`pixel-btn px-2.5 py-1 text-[11px] ${timer.mode === m ? 'pixel-btn-accent' : ''}`}
            >
              {m === 'focus' ? 'FOCUS' : `BREAK ${BREAK_MINUTES}M`}
            </button>
          ))}
        </div>
      </div>

      {/* Clock + digital display + length controls */}
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <AnalogClock progress={progress} skin={clockSkin} />

        <div className="flex w-full flex-1 flex-col gap-3">
          <div
            className="pixel-inset bg-screen text-screen-text font-pixel py-3 text-center text-3xl tabular-nums sm:text-4xl"
            role="timer"
            aria-live="off"
          >
            {formatClock(remainingMs(timer, now))}
          </div>

          {isFocus && idle ? (
            <div className="flex items-stretch gap-2">
              <button
                onClick={() => pomo.changeFocusMinutes(-FOCUS_STEP_MINUTES)}
                disabled={focusMinutes <= FOCUS_MIN_MINUTES}
                className="pixel-btn px-3 py-1.5 text-xs"
                aria-label={`Remove ${FOCUS_STEP_MINUTES} minutes`}
              >
                -{FOCUS_STEP_MINUTES}
              </button>
              <div className="pixel-inset flex flex-1 items-center justify-center text-xs font-bold">
                {focusMinutes} MIN
              </div>
              <button
                onClick={() => pomo.changeFocusMinutes(FOCUS_STEP_MINUTES)}
                disabled={focusMinutes >= FOCUS_MAX_MINUTES}
                className="pixel-btn px-3 py-1.5 text-xs"
                aria-label={`Add ${FOCUS_STEP_MINUTES} minutes`}
              >
                +{FOCUS_STEP_MINUTES}
              </button>
            </div>
          ) : (
            <div className="pixel-inset flex items-center justify-center px-2 py-2 text-center text-[11px]">
              {isFocus ? (
                <span>
                  EARNED <b>{pending.coins}</b> COINS · <b>{pending.xp}</b> XP
                </span>
              ) : (
                <span>BREAK TIME · STRETCH & SIP WATER</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Coin rate info */}
      {isFocus && (
        <div className="pixel-inset flex items-center justify-between px-3 py-1.5 text-[10px]">
          <span>RATE RISES EVERY 10 MIN</span>
          <span className="font-bold">
            {idle ? 1 : rate} / MIN (MAX {MAX_COIN_RATE})
          </span>
        </div>
      )}

      {/* Controls */}
      <div className="grid grid-cols-2 gap-2">
        {idle ? (
          <CtrlBtn onClick={pomo.start} disabled={busy} accent className="col-span-2">
            {isFocus ? 'START FOCUS' : 'START BREAK'}
          </CtrlBtn>
        ) : (
          <>
            {timer.status === 'running' ? (
              <CtrlBtn onClick={pomo.pause} disabled={busy} accent>
                PAUSE
              </CtrlBtn>
            ) : (
              <CtrlBtn onClick={pomo.resume} disabled={busy} accent>
                RESUME
              </CtrlBtn>
            )}
            <CtrlBtn onClick={pomo.stop} disabled={busy}>
              STOP
            </CtrlBtn>
          </>
        )}
      </div>

      {error && (
        <p className="text-danger text-center text-xs" role="alert">
          {error}
        </p>
      )}

      {lastReward && idle && (
        <p className="pixel-inset p-2 text-center text-xs" role="status">
          {lastReward.minutes > 0
            ? `NICE WORK! +${lastReward.coins} COINS, +${lastReward.xp} XP (${lastReward.minutes} MIN)`
            : 'ENDED BEFORE A FULL MINUTE - NO REWARD THIS TIME.'}
        </p>
      )}
    </section>
  )
}

function CtrlBtn({
  children,
  onClick,
  disabled,
  accent = false,
  className = '',
}: {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  accent?: boolean
  className?: string
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`pixel-btn font-pixel py-3 text-[11px] ${accent ? 'pixel-btn-accent' : ''} ${className}`}
    >
      {children}
    </button>
  )
}
