import { describe, expect, it } from 'vitest'
import { elapsedMs, formatClock, isComplete, pauseTimer, remainingMs, resumeTimer, startTimer } from './timer'

const MIN = 60_000

describe('timer', () => {
  it('measures elapsed time from timestamps', () => {
    const s = startTimer('focus', 25 * MIN, 1_000)
    expect(elapsedMs(s, 1_000 + 5 * MIN)).toBe(5 * MIN)
    expect(remainingMs(s, 1_000 + 5 * MIN)).toBe(20 * MIN)
  })

  it('does not count paused time', () => {
    let s = startTimer('focus', 25 * MIN, 0)
    s = pauseTimer(s, 3 * MIN)
    // 10 minutes pass while paused
    expect(elapsedMs(s, 13 * MIN)).toBe(3 * MIN)
    s = resumeTimer(s, 13 * MIN)
    expect(elapsedMs(s, 15 * MIN)).toBe(5 * MIN)
  })

  it('completes and clamps at the duration (e.g. after the tab slept)', () => {
    const s = startTimer('focus', 25 * MIN, 0)
    expect(isComplete(s, 24 * MIN)).toBe(false)
    expect(isComplete(s, 2 * 60 * MIN)).toBe(true)
    expect(elapsedMs(s, 2 * 60 * MIN)).toBe(25 * MIN)
  })

  it('formats as mm:ss', () => {
    expect(formatClock(25 * MIN)).toBe('25:00')
    expect(formatClock(61_000)).toBe('01:01')
    expect(formatClock(0)).toBe('00:00')
  })
})
