import { describe, expect, it } from 'vitest'
import { bonusForMinutes, focusSummary } from './rewards'

const MIN = 60_000

describe('bonusForMinutes', () => {
  it('gives +5 per full 10 minutes', () => {
    expect(bonusForMinutes(9)).toBe(0)
    expect(bonusForMinutes(10)).toBe(5)
    expect(bonusForMinutes(75)).toBe(35)
  })
})

describe('focusSummary', () => {
  it('3 completed 25-min sessions: 75 coins, bonus 35, x3', () => {
    expect(focusSummary(75 * MIN, 3)).toEqual({
      minutes: 75,
      sessions_completed: 3,
      coins: 75,
      bonus: 35,
      session_bonus: 70,
      total: 75 + 105,
      xp: 75,
      worms: 225,
    })
  })

  it('2 completed sessions doubles the bonus', () => {
    const s = focusSummary(60 * MIN, 2)
    expect(s.bonus).toBe(30)
    expect(s.session_bonus).toBe(30)
    expect(s.total).toBe(60 + 60)
    expect(s.worms).toBe(120)
  })

  it('1 session: no session bonus; only full minutes count', () => {
    const s = focusSummary(25 * MIN + 59_000, 1)
    expect(s).toMatchObject({ minutes: 25, bonus: 10, session_bonus: 0, total: 35, worms: 25 })
  })

  it('nothing for no focus', () => {
    expect(focusSummary(30_000, 0).total).toBe(0)
  })
})
