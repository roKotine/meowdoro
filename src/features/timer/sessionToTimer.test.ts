import { describe, expect, it } from 'vitest'
import { sessionToTimer } from './sessionToTimer'
import { elapsedMs } from '../../core/timer'

const MIN = 60_000
const base = { id: 1, planned_minutes: 25, paused_ms: 0, paused_at_ms: null }

describe('sessionToTimer', () => {
  it('maps a running session, correcting for clock differences', () => {
    // Server clock is 1 hour ahead of the local clock.
    const serverNow = 10 * MIN + 3_600_000
    const localNow = 10 * MIN
    const t = sessionToTimer({ ...base, started_at_ms: serverNow - 5 * MIN, server_now_ms: serverNow }, localNow)
    expect(t.status).toBe('running')
    expect(elapsedMs(t, localNow)).toBe(5 * MIN)
  })

  it('excludes paused time', () => {
    const now = 100 * MIN
    // Started 20 min ago, paused for 8 of them, currently running.
    const t = sessionToTimer({ ...base, started_at_ms: now - 20 * MIN, paused_ms: 8 * MIN, server_now_ms: now }, now)
    expect(elapsedMs(t, now)).toBe(12 * MIN)
  })

  it('maps a paused session', () => {
    const now = 100 * MIN
    const t = sessionToTimer(
      { ...base, started_at_ms: now - 30 * MIN, paused_at_ms: now - 10 * MIN, paused_ms: 5 * MIN, server_now_ms: now },
      now,
    )
    expect(t.status).toBe('paused')
    expect(elapsedMs(t, now + 60 * MIN)).toBe(15 * MIN)
  })
})
