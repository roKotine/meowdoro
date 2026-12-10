/**
 * MeowCoin + XP reward rules for a focus cycle (3 focus sessions).
 *
 * - 1 coin and 1 XP per full focused minute. Breaks earn nothing.
 * - +5 bonus coins for every 10 focused minutes, counted across the cycle.
 * - Session bonus: 3 sessions completed = bonus x3, 2 sessions = bonus x2.
 *   (Shown as its own line: the extra on top of the plain bonus.)
 * - Wiggly Worms (fishing bait): 1 per focused minute, x2 for 2 completed
 *   sessions, x3 for 3.
 *
 * NOTE: The server calculates the real reward (private.cycle_reward in
 * supabase/migrations/009_bait.sql). This copy is for display only
 * and must match it.
 */

export const SESSIONS_PER_CYCLE = 3
export const BONUS_EVERY_MINUTES = 10
export const BONUS_COINS = 5

export interface FocusSummary {
  minutes: number
  sessions_completed: number
  /** 1 per focused minute. */
  coins: number
  /** +5 per 10 focused minutes. */
  bonus: number
  /** Extra from completing 2 or 3 sessions. */
  session_bonus: number
  total: number
  xp: number
  /** Fishing bait: minutes x session multiplier. */
  worms: number
}

export function sessionMultiplier(sessionsCompleted: number): number {
  if (sessionsCompleted >= 3) return 3
  if (sessionsCompleted === 2) return 2
  return 1
}

export function bonusForMinutes(minutes: number): number {
  return Math.floor(Math.max(0, minutes) / BONUS_EVERY_MINUTES) * BONUS_COINS
}

export function focusSummary(focusedMs: number, sessionsCompleted: number): FocusSummary {
  const minutes = Math.floor(Math.max(0, focusedMs) / 60_000)
  const bonus = bonusForMinutes(minutes)
  const mult = sessionMultiplier(sessionsCompleted)
  return {
    minutes,
    sessions_completed: sessionsCompleted,
    coins: minutes,
    bonus,
    session_bonus: bonus * (mult - 1),
    total: minutes + bonus * mult,
    xp: minutes,
    worms: minutes * mult,
  }
}
