import { describe, expect, it } from 'vitest'
import { coinRateForMinute, coinsForMinutes, rewardForFocusedMs, xpForMinutes } from './rewards'

describe('coinRateForMinute', () => {
  it('follows the 10-minute steps and caps at 5', () => {
    expect(coinRateForMinute(1)).toBe(1)
    expect(coinRateForMinute(10)).toBe(1)
    expect(coinRateForMinute(11)).toBe(2)
    expect(coinRateForMinute(21)).toBe(3)
    expect(coinRateForMinute(31)).toBe(4)
    expect(coinRateForMinute(41)).toBe(5)
    expect(coinRateForMinute(500)).toBe(5)
  })
})

describe('coinsForMinutes / xpForMinutes', () => {
  it('matches the design doc example: 50 min = 150 coins, 50 XP', () => {
    expect(coinsForMinutes(50)).toBe(150)
    expect(xpForMinutes(50)).toBe(50)
  })

  it('handles a standard 25-minute pomodoro', () => {
    // 10*1 + 10*2 + 5*3
    expect(coinsForMinutes(25)).toBe(45)
  })

  it('earns nothing for zero or negative time', () => {
    expect(coinsForMinutes(0)).toBe(0)
    expect(coinsForMinutes(-5)).toBe(0)
  })
})

describe('rewardForFocusedMs', () => {
  it('only counts full minutes', () => {
    expect(rewardForFocusedMs(59_999)).toEqual({ minutes: 0, coins: 0, xp: 0 })
    expect(rewardForFocusedMs(61_000)).toEqual({ minutes: 1, coins: 1, xp: 1 })
  })
})
