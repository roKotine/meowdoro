/**
 * MeowCoin + XP reward rules (design doc section 2).
 *
 * - Coin rate starts at 1/min and rises by 1 after each completed 10-minute
 *   block of an uninterrupted focus session, capped at 5/min.
 * - XP is a flat 1 per focused minute.
 * - Only FULL minutes earn rewards (open question in the doc; chosen for now).
 *
 * NOTE: This same formula must later live on the server (Supabase function).
 * The browser copy is only used for display / previews.
 */

export const MAX_COIN_RATE = 5
export const MINUTES_PER_RATE_STEP = 10
export const XP_PER_MINUTE = 1

/** Coin rate for a given minute of the session (1-based). */
export function coinRateForMinute(minute: number): number {
  if (minute < 1) return 0
  return Math.min(MAX_COIN_RATE, Math.floor((minute - 1) / MINUTES_PER_RATE_STEP) + 1)
}

/** Total MeowCoins earned for `minutes` full focused minutes. */
export function coinsForMinutes(minutes: number): number {
  const m = Math.max(0, Math.floor(minutes))
  let total = 0
  for (let i = 1; i <= m; i++) total += coinRateForMinute(i)
  return total
}

export function xpForMinutes(minutes: number): number {
  return Math.max(0, Math.floor(minutes)) * XP_PER_MINUTE
}

export interface SessionReward {
  minutes: number
  coins: number
  xp: number
}

/** Reward for a session given the focused time in milliseconds. */
export function rewardForFocusedMs(focusedMs: number): SessionReward {
  const minutes = Math.floor(Math.max(0, focusedMs) / 60_000)
  return { minutes, coins: coinsForMinutes(minutes), xp: xpForMinutes(minutes) }
}
