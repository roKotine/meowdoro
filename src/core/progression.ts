/**
 * Level progression (design doc section 2). Level cap 100.
 *
 * XP needed to go from `level` to `level + 1` = BASE + STEP * (level - 1).
 * With 1 XP per focused minute, reaching level 100 takes ~53,460 minutes
 * (~890 hours) of study. Tweak BASE/STEP to rebalance.
 */

export const MAX_LEVEL = 100
export const XP_BASE = 50
export const XP_STEP = 10

export function xpToNextLevel(level: number): number {
  if (level >= MAX_LEVEL) return 0
  return XP_BASE + XP_STEP * (level - 1)
}

/** Total XP required to reach `level` from level 1. */
export function totalXpForLevel(level: number): number {
  let total = 0
  for (let l = 1; l < Math.min(level, MAX_LEVEL); l++) total += xpToNextLevel(l)
  return total
}

export interface LevelInfo {
  level: number
  /** XP earned inside the current level. */
  xpIntoLevel: number
  /** XP needed to finish the current level (0 at max level). */
  xpForThisLevel: number
}

export function levelFromTotalXp(totalXp: number): LevelInfo {
  let level = 1
  let remaining = Math.max(0, Math.floor(totalXp))
  while (level < MAX_LEVEL && remaining >= xpToNextLevel(level)) {
    remaining -= xpToNextLevel(level)
    level++
  }
  return { level, xpIntoLevel: level === MAX_LEVEL ? 0 : remaining, xpForThisLevel: xpToNextLevel(level) }
}
