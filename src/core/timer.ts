/**
 * Timestamp-based Pomodoro timer (design doc section 8).
 *
 * Elapsed time is computed from Date.now() differences instead of counting
 * interval ticks, so the timer stays correct if the browser tab sleeps or a
 * mobile app is suspended. All functions are pure: (state, now) -> new state.
 */

export type TimerStatus = 'idle' | 'running' | 'paused'

export interface TimerState {
  status: TimerStatus
  durationMs: number
  /** Timestamp of the most recent start/resume, null when not running. */
  runningSince: number | null
  /** Time accumulated before the most recent resume. */
  accumulatedMs: number
}

export const idleTimer = (durationMs: number): TimerState => ({
  status: 'idle',
  durationMs,
  runningSince: null,
  accumulatedMs: 0,
})

export function startTimer(durationMs: number, now: number): TimerState {
  return { status: 'running', durationMs, runningSince: now, accumulatedMs: 0 }
}

export function pauseTimer(s: TimerState, now: number): TimerState {
  if (s.status !== 'running') return s
  return { ...s, status: 'paused', runningSince: null, accumulatedMs: elapsedMs(s, now) }
}

export function resumeTimer(s: TimerState, now: number): TimerState {
  if (s.status !== 'paused') return s
  return { ...s, status: 'running', runningSince: now }
}

/** Elapsed time, never exceeding the session duration. */
export function elapsedMs(s: TimerState, now: number): number {
  const live = s.status === 'running' && s.runningSince !== null ? now - s.runningSince : 0
  return Math.min(s.durationMs, s.accumulatedMs + Math.max(0, live))
}

export function remainingMs(s: TimerState, now: number): number {
  return s.durationMs - elapsedMs(s, now)
}

export function isComplete(s: TimerState, now: number): boolean {
  return s.status !== 'idle' && remainingMs(s, now) <= 0
}

/* ---- Focus length setting (the +5 / -5 buttons) ---- */
export const FOCUS_MIN_MINUTES = 5
export const FOCUS_MAX_MINUTES = 90
export const FOCUS_STEP_MINUTES = 5
export const DEFAULT_FOCUS_MINUTES = 25

export function clampFocusMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return DEFAULT_FOCUS_MINUTES
  return Math.min(FOCUS_MAX_MINUTES, Math.max(FOCUS_MIN_MINUTES, Math.round(minutes)))
}

export function adjustFocusMinutes(current: number, delta: number): number {
  return clampFocusMinutes(current + delta)
}

/* ---- Break length setting ---- */
export const BREAK_MIN_MINUTES = 5
export const BREAK_MAX_MINUTES = 30
export const BREAK_STEP_MINUTES = 5
export const DEFAULT_BREAK_MINUTES = 5

export function clampBreakMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return DEFAULT_BREAK_MINUTES
  return Math.min(BREAK_MAX_MINUTES, Math.max(BREAK_MIN_MINUTES, Math.round(minutes)))
}

export function formatClock(ms: number): string {
  const totalSec = Math.ceil(Math.max(0, ms) / 1000)
  const m = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}
