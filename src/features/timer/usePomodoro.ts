import { useCallback, useEffect, useRef, useState } from 'react'
import { loadJson, saveJson } from '../../lib/localSave'
import { api, type ServerSession } from '../../lib/api'
import type { SessionReward } from '../../core/rewards'
import {
  adjustFocusMinutes,
  clampFocusMinutes,
  DEFAULT_FOCUS_MINUTES,
  idleTimer,
  isComplete,
  pauseTimer,
  resumeTimer,
  startTimer,
  type TimerMode,
  type TimerState,
} from '../../core/timer'
import { sessionToTimer } from './sessionToTimer'

const MIN = 60_000
export const BREAK_MINUTES = 5

const NO_REWARD: SessionReward = { minutes: 0, coins: 0, xp: 0 }

interface Options {
  /** Called after the server has paid out a focus session. */
  onFocusEnded: () => void
}

/**
 * Pomodoro controller.
 * - FOCUS sessions live on the server: it records start/pause/stop times and
 *   calculates the reward. The local timer is only a display of that.
 * - BREAK timers are local only (no rewards involved).
 * Pausing keeps the reward rate; stopping ends the session (rate resets).
 */
export function usePomodoro({ onFocusEnded }: Options) {
  const [focusMinutes, setFocusMinutes] = useState<number>(() =>
    clampFocusMinutes(loadJson('focusMinutes', { v: DEFAULT_FOCUS_MINUTES }).v),
  )
  const [timer, setTimer] = useState<TimerState>(() => idleTimer('focus', focusMinutes * MIN))
  const [now, setNow] = useState(() => Date.now())
  const [lastReward, setLastReward] = useState<SessionReward | null>(null)
  const [busy, setBusy] = useState(true) // true while talking to the server
  const [error, setError] = useState<string | null>(null)

  const endedRef = useRef(onFocusEnded)
  endedRef.current = onFocusEnded

  useEffect(() => saveJson('focusMinutes', { v: focusMinutes }), [focusMinutes])

  const applySession = useCallback(
    (s: ServerSession | null) => {
      const t = Date.now()
      setNow(t)
      setTimer(s ? sessionToTimer(s, t) : idleTimer('focus', focusMinutes * MIN))
    },
    [focusMinutes],
  )

  /** Runs a server call with busy/error handling. */
  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }, [])

  // On load, resume any focus session still running on the server
  // (e.g. after a page refresh or on another device).
  useEffect(() => {
    let cancelled = false
    api
      .getActiveFocus()
      .then((s) => {
        if (!cancelled && s) applySession(s)
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
      .finally(() => !cancelled && setBusy(false))
    return () => {
      cancelled = true
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- run once on load

  // Re-render a few times per second while running (display only).
  useEffect(() => {
    if (timer.status !== 'running') return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [timer.status])

  const finishFocusOnServer = useCallback(async () => {
    const reward = await api.endFocus()
    setLastReward(reward ?? NO_REWARD)
    endedRef.current()
  }, [])

  // Natural completion. The ref guard stops a session being ended twice.
  const handledRef = useRef<TimerState | null>(null)
  useEffect(() => {
    if (!isComplete(timer, now) || handledRef.current === timer) return
    handledRef.current = timer
    if (timer.mode === 'focus') {
      void run(async () => {
        await finishFocusOnServer()
        setTimer(idleTimer('break', BREAK_MINUTES * MIN))
      })
    } else {
      setTimer(idleTimer('focus', focusMinutes * MIN))
    }
  }, [timer, now, focusMinutes, run, finishFocusOnServer])

  const start = useCallback(() => {
    setLastReward(null)
    if (timer.mode === 'focus') {
      void run(async () => applySession(await api.startFocus(focusMinutes)))
    } else {
      const t = Date.now()
      setNow(t)
      setTimer(startTimer('break', BREAK_MINUTES * MIN, t))
    }
  }, [timer.mode, focusMinutes, run, applySession])

  const pause = useCallback(() => {
    if (timer.mode === 'focus') void run(async () => applySession(await api.pauseFocus()))
    else setTimer((s) => pauseTimer(s, Date.now()))
  }, [timer.mode, run, applySession])

  const resume = useCallback(() => {
    if (timer.mode === 'focus') {
      void run(async () => applySession(await api.resumeFocus()))
    } else {
      const t = Date.now()
      setNow(t)
      setTimer((s) => resumeTimer(s, t))
    }
  }, [timer.mode, run, applySession])

  /** Stop early. Focus sessions still pay out for full minutes completed. */
  const stop = useCallback(() => {
    if (timer.mode === 'focus' && timer.status !== 'idle') {
      void run(async () => {
        await finishFocusOnServer()
        setTimer(idleTimer('focus', focusMinutes * MIN))
      })
    } else {
      setTimer(idleTimer('focus', focusMinutes * MIN))
    }
  }, [timer.mode, timer.status, focusMinutes, run, finishFocusOnServer])

  const switchMode = useCallback(
    (mode: TimerMode) => {
      if (timer.status !== 'idle') return
      setTimer(idleTimer(mode, (mode === 'focus' ? focusMinutes : BREAK_MINUTES) * MIN))
    },
    [timer.status, focusMinutes],
  )

  /** The +5 / -5 buttons. Only while the focus timer is not running. */
  const changeFocusMinutes = useCallback(
    (delta: number) => {
      if (timer.status !== 'idle' || timer.mode !== 'focus') return
      const m = adjustFocusMinutes(focusMinutes, delta)
      setFocusMinutes(m)
      setTimer(idleTimer('focus', m * MIN))
    },
    [timer.status, timer.mode, focusMinutes],
  )

  return {
    timer,
    now,
    focusMinutes,
    lastReward,
    busy,
    error,
    start,
    pause,
    resume,
    stop,
    switchMode,
    changeFocusMinutes,
  }
}
