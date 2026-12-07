import { describe, expect, it } from 'vitest'
import {
  adjustFocusMinutes,
  clampBreakMinutes,
  clampFocusMinutes,
  elapsedMs,
  formatClock,
  isComplete,
  pauseTimer,
  remainingMs,
  resumeTimer,
  startTimer,
} from './timer'

describe('focus length (+5 / -5)', () => {
  it('adds and removes 5 minutes', () => {
    expect(adjustFocusMinutes(25, 5)).toBe(30)
    expect(adjustFocusMinutes(25, -5)).toBe(20)
  })

  it('caps at 90 and never goes below 5', () => {
    expect(adjustFocusMinutes(90, 5)).toBe(90)
    expect(adjustFocusMinutes(88, 5)).toBe(90)
    expect(adjustFocusMinutes(5, -5)).toBe(5)
  })

  it('repairs bad saved values', () => {
    expect(clampFocusMinutes(500)).toBe(90)
    expect(clampFocusMinutes(Number.NaN)).toBe(25)
  })

  it('keeps breaks between 5 and 30 minutes', () => {
    expect(clampBreakMinutes(45)).toBe(30)
    expect(clampBreakMinutes(1)).toBe(5)
  })
})

const MIN = 60_000

describe('timer', () => {
  it('measures elapsed time from timestamps', () => {
    const s = startTimer(25 * MIN, 1_000)
    expect(elapsedMs(s, 1_000 + 5 * MIN)).toBe(5 * MIN)
    expect(remainingMs(s, 1_000 + 5 * MIN)).toBe(20 * MIN)
  })

  it('does not count paused time', () => {
    let s = startTimer(25 * MIN, 0)
    s = pauseTimer(s, 3 * MIN)
    // 10 minutes pass while paused
    expect(elapsedMs(s, 13 * MIN)).toBe(3 * MIN)
    s = resumeTimer(s, 13 * MIN)
    expect(elapsedMs(s, 15 * MIN)).toBe(5 * MIN)
  })

  it('completes and clamps at the duration (e.g. after the tab slept)', () => {
    const s = startTimer(25 * MIN, 0)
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
