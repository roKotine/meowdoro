import { describe, expect, it } from 'vitest'
import { MAX_LEVEL, levelFromTotalXp, totalXpForLevel, xpToNextLevel } from './progression'

describe('progression', () => {
  it('starts at level 1 with 0 XP', () => {
    expect(levelFromTotalXp(0)).toEqual({ level: 1, xpIntoLevel: 0, xpForThisLevel: 50 })
  })

  it('requires more XP for each level', () => {
    expect(xpToNextLevel(2)).toBeGreaterThan(xpToNextLevel(1))
  })

  it('levels up exactly at the threshold', () => {
    expect(levelFromTotalXp(49).level).toBe(1)
    expect(levelFromTotalXp(50).level).toBe(2)
    expect(levelFromTotalXp(totalXpForLevel(10)).level).toBe(10)
  })

  it('caps at the max level', () => {
    const info = levelFromTotalXp(10_000_000)
    expect(info.level).toBe(MAX_LEVEL)
    expect(info.xpForThisLevel).toBe(0)
  })
})
