import { describe, expect, it } from 'vitest'
import { cycleLengthMs, focusedMsAt, phaseAt, sessionsCompletedAt } from './focusCycle'

const MIN = 60_000
const plan = { focusMs: 25 * MIN, breakMs: 5 * MIN }

describe('focus cycle timeline', () => {
  it('is focus, break, focus, break, focus', () => {
    expect(cycleLengthMs(plan)).toBe(85 * MIN)
    expect(phaseAt(plan, 0)).toMatchObject({ kind: 'focus', index: 0 })
    expect(phaseAt(plan, 26 * MIN)).toMatchObject({ kind: 'break', index: 0, elapsedMs: MIN })
    expect(phaseAt(plan, 30 * MIN)).toMatchObject({ kind: 'focus', index: 1, elapsedMs: 0 })
    expect(phaseAt(plan, 84 * MIN)).toMatchObject({ kind: 'focus', index: 2 })
    expect(phaseAt(plan, 85 * MIN)).toEqual({ kind: 'done' })
  })

  it('counts focus time and completed sessions, not breaks', () => {
    expect(focusedMsAt(plan, 28 * MIN)).toBe(25 * MIN)
    expect(sessionsCompletedAt(plan, 28 * MIN)).toBe(1)
    expect(focusedMsAt(plan, 40 * MIN)).toBe(35 * MIN)
    expect(focusedMsAt(plan, 85 * MIN)).toBe(75 * MIN)
    expect(sessionsCompletedAt(plan, 85 * MIN)).toBe(3)
  })
})
