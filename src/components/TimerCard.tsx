import type { ReactNode } from 'react'
import { usePomodoro } from '../features/timer/usePomodoro'
import { FocusSummaryDialog } from '../features/timer/FocusSummaryDialog'
import { WormIcon } from './WormIcon'
import { BONUS_COINS, BONUS_EVERY_MINUTES, focusSummary, SESSIONS_PER_CYCLE } from '../core/rewards'
import {
  BREAK_MAX_MINUTES,
  BREAK_MIN_MINUTES,
  BREAK_STEP_MINUTES,
  FOCUS_MAX_MINUTES,
  FOCUS_MIN_MINUTES,
  FOCUS_STEP_MINUTES,
  formatClock,
} from '../core/timer'
import type { ClockSkin } from '../core/skins'
import { AnalogClock } from './AnalogClock'
import { CoinIcon } from './CoinIcon'
import { SessionBalls } from './SessionBalls'

type Pomodoro = ReturnType<typeof usePomodoro>

const MIN = 60_000

/** Centre card: clock, digital display, settings/progress, controls, session balls. */
export function TimerCard({ pomo, clockSkin }: { pomo: Pomodoro; clockSkin: ClockSkin }) {
  const { phase, idle, busy, error, focusMinutes, breakMinutes, sessionsCompleted } = pomo
  const active = phase && phase.kind !== 'done' ? phase : null
  const onBreak = active?.kind === 'break'
  const progress = active ? active.elapsedMs / active.lengthMs : 0
  const remaining = active ? active.lengthMs - active.elapsedMs : idle ? focusMinutes * MIN : 0
  const earned = focusSummary(pomo.focusedMs, sessionsCompleted)
  const focusedMin = Math.floor(pomo.focusedMs / MIN)
  const nextBonusIn = BONUS_EVERY_MINUTES - (focusedMin % BONUS_EVERY_MINUTES)

  const status = idle
    ? `${SESSIONS_PER_CYCLE} SESSIONS`
    : active
      ? `${onBreak ? 'BREAK' : 'SESSION'} ${active.index + 1}/${SESSIONS_PER_CYCLE}${pomo.paused ? ' · PAUSED' : ''}`
      : 'DONE'

  return (
    <section className="pixel-box flex flex-col gap-4 p-4" aria-label="Focus timer">
      {/* Header */}
      <div className="border-line flex items-center justify-between gap-2 border-b-3 pb-3">
        <h2 className="font-pixel text-sm">FOCUS</h2>
        <span className={`pixel-inset px-2 py-1 text-[11px] font-bold ${onBreak ? 'text-muted' : ''}`}>{status}</span>
      </div>

      {/* Clock + digital display + settings/progress */}
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <AnalogClock progress={progress} skin={clockSkin} />

        <div className="flex w-full flex-1 flex-col gap-3">
          <div
            className="pixel-inset bg-screen text-screen-text font-pixel py-3 text-center text-3xl tabular-nums sm:text-4xl"
            role="timer"
            aria-live="off"
          >
            {formatClock(remaining)}
          </div>

          {idle ? (
            <>
              <Stepper
                label="FOCUS"
                value={focusMinutes}
                step={FOCUS_STEP_MINUTES}
                min={FOCUS_MIN_MINUTES}
                max={FOCUS_MAX_MINUTES}
                onChange={pomo.changeFocusMinutes}
              />
              <Stepper
                label="BREAK"
                value={breakMinutes}
                step={BREAK_STEP_MINUTES}
                min={BREAK_MIN_MINUTES}
                max={BREAK_MAX_MINUTES}
                onChange={pomo.changeBreakMinutes}
              />
            </>
          ) : (
            <div className="pixel-inset flex items-center justify-center gap-1 px-2 py-2 text-center text-[11px]">
              {pomo.summary ? (
                <span>ALL DONE! CLAIM YOUR MEOWCOINS</span>
              ) : onBreak ? (
                <span>BREAK TIME · STRETCH & SIP WATER</span>
              ) : (
                <>
                  <span>EARNED</span>
                  <CoinIcon />
                  <b>{earned.coins + earned.bonus}</b>
                  <span>· {earned.xp} XP ·</span>
                  <WormIcon />
                  <b>{earned.worms}</b>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bonus info */}
      <div className="pixel-inset flex items-center justify-between gap-2 px-3 py-1.5 text-[10px]">
        <span className="flex items-center gap-1">
          +{BONUS_COINS} <CoinIcon className="size-3" /> EVERY {BONUS_EVERY_MINUTES} MIN FOCUS
        </span>
        <span className="font-bold">{idle || pomo.summary ? '2 SESSIONS x2 · 3 x3' : `NEXT BONUS IN ${nextBonusIn} MIN`}</span>
      </div>

      {/* Controls */}
      {idle ? (
        <CtrlBtn onClick={pomo.start} disabled={busy} accent>
          START FOCUS
        </CtrlBtn>
      ) : pomo.summary ? (
        <CtrlBtn onClick={pomo.claim} disabled={busy} accent>
          CLAIM
        </CtrlBtn>
      ) : (
        <div className={`grid gap-2 ${onBreak ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {pomo.paused ? (
            <CtrlBtn onClick={pomo.resume} disabled={busy} accent>
              RESUME
            </CtrlBtn>
          ) : (
            <CtrlBtn onClick={pomo.pause} disabled={busy || !active} accent>
              PAUSE
            </CtrlBtn>
          )}
          {onBreak && (
            <CtrlBtn onClick={pomo.skipBreak} disabled={busy}>
              SKIP BREAK
            </CtrlBtn>
          )}
          <CtrlBtn onClick={pomo.end} disabled={busy || !active}>
            END SESSION
          </CtrlBtn>
        </div>
      )}

      {error && (
        <p className="text-danger text-center text-xs" role="alert">
          {error}
        </p>
      )}

      {/* Session balls */}
      <SessionBalls completed={sessionsCompleted} current={active?.kind === 'focus' ? active.index : null} />

      {pomo.summary && <FocusSummaryDialog summary={pomo.summary} onClaim={pomo.claim} busy={busy} />}
    </section>
  )
}

function Stepper({
  label,
  value,
  step,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  step: number
  min: number
  max: number
  onChange: (delta: number) => void
}) {
  return (
    <div className="flex items-stretch gap-2">
      <button
        onClick={() => onChange(-step)}
        disabled={value <= min}
        className="pixel-btn px-3 py-1.5 text-xs"
        aria-label={`${label.toLowerCase()}: remove ${step} minutes`}
      >
        -{step}
      </button>
      <div className="pixel-inset flex flex-1 items-center justify-between px-3 text-xs">
        <span className="text-muted text-[10px]">{label}</span>
        <b>{value} MIN</b>
      </div>
      <button
        onClick={() => onChange(step)}
        disabled={value >= max}
        className="pixel-btn px-3 py-1.5 text-xs"
        aria-label={`${label.toLowerCase()}: add ${step} minutes`}
      >
        +{step}
      </button>
    </div>
  )
}

function CtrlBtn({
  children,
  onClick,
  disabled,
  accent = false,
}: {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  accent?: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`pixel-btn font-pixel py-3 text-[11px] ${accent ? 'pixel-btn-accent' : ''}`}
    >
      {children}
    </button>
  )
}
