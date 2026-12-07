import { describe, expect, it } from 'vitest'
import { cycleToTimer } from './cycleToTimer'
import { elapsedMs } from '../../core/timer'

const MIN = 60_000
const base = {
  id: 1,
  focus_minutes: 25,
  break_minutes: 5,
  paused_ms: 0,
  paused_at_ms: null,
  skipped_ms: 0,
  summary: null,
}

describe('cycleToTimer', () => {
  it('maps a running cycle, correcting for clock differences', () => {
    // Server clock is 1 hour ahead of the local clock.
    const serverNow = 10 * MIN + 3_600_000
    const localNow = 10 * MIN
    const t = cycleToTimer({ ...base, started_at_ms: serverNow - 5 * MIN, server_now_ms: serverNow }, localNow)
    expect(t.status).toBe('running')
    expect(t.durationMs).toBe(85 * MIN)
    expect(elapsedMs(t, localNow)).toBe(5 * MIN)
  })

  it('excludes paused time and adds skipped break time', () => {
    const now = 100 * MIN
    // Started 30 min ago, paused for 8, skipped 3 min of a break.
    const t = cycleToTimer(
      { ...base, started_at_ms: now - 30 * MIN, paused_ms: 8 * MIN, skipped_ms: 3 * MIN, server_now_ms: now },
      now,
    )
    expect(elapsedMs(t, now)).toBe(25 * MIN)
  })

  it('maps a paused cycle', () => {
    const now = 100 * MIN
    const t = cycleToTimer(
      { ...base, started_at_ms: now - 30 * MIN, paused_at_ms: now - 10 * MIN, paused_ms: 5 * MIN, server_now_ms: now },
      now,
    )
    expect(t.status).toBe('paused')
    expect(elapsedMs(t, now + 60 * MIN)).toBe(15 * MIN)
  })
})
