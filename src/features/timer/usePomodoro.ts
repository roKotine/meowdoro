import { useCallback, useEffect, useRef, useState } from 'react'
import { loadJson, saveJson } from '../../lib/localSave'
import { api, type ServerCycle } from '../../lib/api'
import type { FocusSummary } from '../../core/rewards'
import { playSound } from '../../lib/sound'
import { cycleLengthMs, focusedMsAt, phaseAt, sessionsCompletedAt, type Phase } from '../../core/focusCycle'
import {
  adjustFocusMinutes,
  clampBreakMinutes,
  clampFocusMinutes,
  DEFAULT_BREAK_MINUTES,
  DEFAULT_FOCUS_MINUTES,
  elapsedMs,
  idleTimer,
  type TimerState,
} from '../../core/timer'
import { cycleToTimer, planOf } from './cycleToTimer'

interface Options {
  /** Called after a cycle's reward has been claimed (paid out), with what was paid. */
  onFocusEnded: (claimed: FocusSummary | null) => void
}

/**
 * Focus cycle controller: 3 focus sessions with breaks in between.
 * The cycle lives on the server: it records start/pause/skip times and
 * calculates the reward. The local timer only displays it.
 * Flow: START -> focus/break/focus/break/focus -> summary -> CLAIM.
 */
export function usePomodoro({ onFocusEnded }: Options) {
  const [focusMinutes, setFocusMinutes] = useState<number>(() =>
    clampFocusMinutes(loadJson('focusMinutes', { v: DEFAULT_FOCUS_MINUTES }).v),
  )
  const [breakMinutes, setBreakMinutes] = useState<number>(() =>
    clampBreakMinutes(loadJson('breakMinutes', { v: DEFAULT_BREAK_MINUTES }).v),
  )
  const [cycle, setCycle] = useState<ServerCycle | null>(null)
  const [timer, setTimer] = useState<TimerState | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [busy, setBusy] = useState(true) // true while talking to the server
  const [error, setError] = useState<string | null>(null)

  const endedRef = useRef(onFocusEnded)
  endedRef.current = onFocusEnded

  useEffect(() => saveJson('focusMinutes', { v: focusMinutes }), [focusMinutes])
  useEffect(() => saveJson('breakMinutes', { v: breakMinutes }), [breakMinutes])

  const apply = useCallback((c: ServerCycle | null) => {
    const t = Date.now()
    setNow(t)
    setCycle(c)
    setTimer(c && !c.summary ? cycleToTimer(c, t) : null)
  }, [])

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

  // On load, pick up a cycle still running (or waiting to be claimed) on the
  // server, e.g. after a page refresh or from another device.
  useEffect(() => {
    let cancelled = false
    api
      .getFocusCycle()
      .then((c) => !cancelled && apply(c))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
      .finally(() => !cancelled && setBusy(false))
    return () => {
      cancelled = true
    }
  }, [apply])

  // Re-render a few times per second while running (display only).
  useEffect(() => {
    if (timer?.status !== 'running') return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [timer?.status])

  const summary = cycle?.summary ?? null
  const plan = cycle ? planOf(cycle) : planOf({ focus_minutes: focusMinutes, break_minutes: breakMinutes })
  const pos = timer ? elapsedMs(timer, now) : 0
  const phase: Phase | null = timer ? phaseAt(plan, pos) : null
  const sessionsCompleted = summary ? summary.sessions_completed : timer ? sessionsCompletedAt(plan, pos) : 0
  const focusedMs = timer ? focusedMsAt(plan, pos) : 0

  // Sound when a focus session finishes and when a break runs out
  // (not on page load, and not when the player skips the break themselves).
  const phaseKey = phase ? (phase.kind === 'done' ? 'done' : `${phase.kind}${phase.index}`) : null
  const lastPhaseRef = useRef<{ id: number; key: string; n: number } | null>(null)
  const skippedRef = useRef(false)
  useEffect(() => {
    if (!cycle || !phaseKey) {
      if (!cycle) lastPhaseRef.current = null
      return
    }
    const prev = lastPhaseRef.current
    if (prev && prev.id === cycle.id && prev.key !== phaseKey) {
      const focusDone = sessionsCompleted > prev.n
      const breakOver = prev.key.startsWith('break') && phaseKey.startsWith('focus') && !skippedRef.current
      if (focusDone || breakOver) playSound('session-complete')
    }
    skippedRef.current = false
    lastPhaseRef.current = { id: cycle.id, key: phaseKey, n: sessionsCompleted }
  }, [cycle, phaseKey, sessionsCompleted])

  // Last focus session finished: ask the server to end the cycle (shows summary).
  const finishedRef = useRef<number | null>(null)
  useEffect(() => {
    if (!cycle || summary || phase?.kind !== 'done' || finishedRef.current === cycle.id) return
    finishedRef.current = cycle.id
    void run(async () => apply(await api.endFocusCycle()))
  }, [cycle, summary, phase?.kind, run, apply])

  const start = useCallback(() => {
    void run(async () => apply(await api.startFocusCycle(focusMinutes, breakMinutes)))
  }, [focusMinutes, breakMinutes, run, apply])

  const pause = useCallback(() => void run(async () => apply(await api.pauseFocusCycle())), [run, apply])
  const resume = useCallback(() => void run(async () => apply(await api.resumeFocusCycle())), [run, apply])
  const skipBreak = useCallback(
    () =>
      void run(async () => {
        const c = await api.skipBreak()
        skippedRef.current = true
        apply(c)
      }),
    [run, apply],
  )
  const end = useCallback(() => void run(async () => apply(await api.endFocusCycle())), [run, apply])

  const claim = useCallback(() => {
    void run(async () => {
      const claimed = await api.claimFocusCycle()
      apply(null)
      endedRef.current(claimed)
    })
  }, [run, apply])

  /** The +5 / -5 buttons. Only before a cycle starts. */
  const changeFocusMinutes = useCallback(
    (delta: number) => {
      if (!cycle) setFocusMinutes((m) => adjustFocusMinutes(m, delta))
    },
    [cycle],
  )
  const changeBreakMinutes = useCallback(
    (delta: number) => {
      if (!cycle) setBreakMinutes((m) => clampBreakMinutes(m + delta))
    },
    [cycle],
  )

  return {
    /** Timer for the whole cycle, null when idle or showing the summary. */
    timer: timer ?? idleTimer(cycleLengthMs(plan)),
    running: timer?.status === 'running',
    paused: timer?.status === 'paused',
    idle: !cycle,
    now,
    phase,
    focusedMs,
    sessionsCompleted,
    summary,
    focusMinutes,
    breakMinutes,
    busy,
    error,
    start,
    pause,
    resume,
    skipBreak,
    end,
    claim,
    changeFocusMinutes,
    changeBreakMinutes,
  }
}
