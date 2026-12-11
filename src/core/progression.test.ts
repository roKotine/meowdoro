import { describe, expect, it } from 'vitest'
import { MAX_LEVEL, levelColor, levelFromTotalXp, levelTextColor, totalXpForLevel, xpToNextLevel } from './progression'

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

describe('levelColor', () => {
  it('uses one colour per band of 10 levels, and a special one at 100', () => {
    expect(levelColor(1)).toBe('#94a3b8')
    expect(levelColor(9)).toBe('#94a3b8')
    expect(levelColor(10)).toBe('#d97b1e')
    expect(levelColor(59)).toBe('#a855f7')
    expect(levelColor(99)).toBe('#67e8f9')
    expect(levelColor(100)).toBe('#fde047')
  })
  it('picks dark text on light badges', () => {
    expect(levelTextColor(100)).toBe('#1e1b2e')
    expect(levelTextColor(45)).toBe('#ffffff')
  })
})
