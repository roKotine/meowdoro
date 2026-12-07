/**
 * A focus cycle is one timeline:
 *   focus 1 | break 1 | focus 2 | break 2 | focus 3
 * The timer tracks one position along it (ms); everything else - which phase
 * you're in, focused time, completed sessions - is worked out from that.
 * Must match the server (supabase/migrations/006_focus_cycles.sql).
 */

import { SESSIONS_PER_CYCLE } from './rewards'

export interface CyclePlan {
  focusMs: number
  breakMs: number
}

export type Phase =
  | { kind: 'focus' | 'break'; index: number; elapsedMs: number; lengthMs: number }
  | { kind: 'done' }

export const cycleLengthMs = ({ focusMs, breakMs }: CyclePlan) =>
  SESSIONS_PER_CYCLE * focusMs + (SESSIONS_PER_CYCLE - 1) * breakMs

export function phaseAt(plan: CyclePlan, pos: number): Phase {
  const { focusMs, breakMs } = plan
  if (pos >= cycleLengthMs(plan)) return { kind: 'done' }
  const p = Math.max(0, pos)
  const index = Math.floor(p / (focusMs + breakMs))
  const into = p - index * (focusMs + breakMs)
  return into < focusMs
    ? { kind: 'focus', index, elapsedMs: into, lengthMs: focusMs }
    : { kind: 'break', index, elapsedMs: into - focusMs, lengthMs: breakMs }
}

/** Focus time so far (breaks don't count). */
export function focusedMsAt({ focusMs, breakMs }: CyclePlan, pos: number): number {
  let total = 0
  for (let k = 0; k < SESSIONS_PER_CYCLE; k++) {
    total += Math.min(Math.max(pos - k * (focusMs + breakMs), 0), focusMs)
  }
  return total
}

/** Focus sessions finished so far. */
export function sessionsCompletedAt({ focusMs, breakMs }: CyclePlan, pos: number): number {
  let n = 0
  for (let k = 0; k < SESSIONS_PER_CYCLE; k++) if (pos >= k * (focusMs + breakMs) + focusMs) n++
  return n
}
