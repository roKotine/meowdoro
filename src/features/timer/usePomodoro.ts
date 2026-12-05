import { useCallback, useEffect, useRef, useState } from 'react'
import { loadJson, saveJson } from '../../lib/localSave'
import { rewardForFocusedMs, type SessionReward } from '../../core/rewards'
import {
  elapsedMs,
  idleTimer,
  isComplete,
  pauseTimer,
  resumeTimer,
  startTimer,
  type TimerMode,
  type TimerState,
} from '../../core/timer'

const MIN = 60_000
export const FOCUS_OPTIONS = [25, 50, 60, 90] as const
export const BREAK_MINUTES = 5

interface Options {
  /** Called when a focus session finishes or is stopped early. */
  onFocusReward: (reward: SessionReward) => void
}

/**
 * Pomodoro controller. Persists timer state so a page reload resumes it.
 * Pausing keeps the reward rate; stopping ends the session (rate resets).
 */
export function usePomodoro({ onFocusReward }: Options) {
  const [focusMinutes, setFocusMinutes] = useState<number>(() => loadJson('focusMinutes', { v: 25 }).v)
  const [timer, setTimer] = useState<TimerState>(() =>
    loadJson('timer', idleTimer('focus', focusMinutes * MIN)),
  )
  const [now, setNow] = useState(() => Date.now())
  const [lastReward, setLastReward] = useState<SessionReward | null>(null)

  const rewardRef = useRef(onFocusReward)
  rewardRef.current = onFocusReward

  useEffect(() => saveJson('timer', timer), [timer])
  useEffect(() => saveJson('focusMinutes', { v: focusMinutes }), [focusMinutes])

  // Re-render a few times per second while running (display only; the
  // real elapsed time always comes from timestamps).
  useEffect(() => {
    if (timer.status !== 'running') return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [timer.status])

  const finishFocus = useCallback((state: TimerState, at: number) => {
    const reward = rewardForFocusedMs(elapsedMs(state, at))
    if (reward.minutes > 0) rewardRef.current(reward)
    setLastReward(reward)
  }, [])

  // Handle natural completion. The ref guard makes sure a session is only
  // rewarded once, even if this effect runs twice (React StrictMode).
  const handledRef = useRef<TimerState | null>(null)
  useEffect(() => {
    if (!isComplete(timer, now) || handledRef.current === timer) return
    handledRef.current = timer
    if (timer.mode === 'focus') {
      finishFocus(timer, now)
      setTimer(idleTimer('break', BREAK_MINUTES * MIN))
    } else {
      setTimer(idleTimer('focus', focusMinutes * MIN))
    }
  }, [timer, now, focusMinutes, finishFocus])

  const start = useCallback(() => {
    const t = Date.now()
    setLastReward(null)
    setNow(t)
    setTimer((s) => startTimer(s.mode, s.mode === 'focus' ? focusMinutes * MIN : BREAK_MINUTES * MIN, t))
  }, [focusMinutes])

  const pause = useCallback(() => setTimer((s) => pauseTimer(s, Date.now())), [])
  const resume = useCallback(() => {
    const t = Date.now()
    setNow(t)
    setTimer((s) => resumeTimer(s, t))
  }, [])

  /** Stop early. Focus sessions still pay out for full minutes completed. */
  const stop = useCallback(() => {
    const t = Date.now()
    if (timer.mode === 'focus' && timer.status !== 'idle') finishFocus(timer, t)
    setTimer(idleTimer('focus', focusMinutes * MIN))
  }, [timer, focusMinutes, finishFocus])

  const switchMode = useCallback(
    (mode: TimerMode) => {
      if (timer.status !== 'idle') return
      setTimer(idleTimer(mode, (mode === 'focus' ? focusMinutes : BREAK_MINUTES) * MIN))
    },
    [timer.status, focusMinutes],
  )

  const chooseFocusMinutes = useCallback(
    (m: number) => {
      if (timer.status !== 'idle') return
      setFocusMinutes(m)
      if (timer.mode === 'focus') setTimer(idleTimer('focus', m * MIN))
    },
    [timer.status, timer.mode],
  )

  return { timer, now, focusMinutes, lastReward, start, pause, resume, stop, switchMode, chooseFocusMinutes }
}
