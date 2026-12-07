import type { ServerCycle } from '../../lib/api'
import { cycleLengthMs, type CyclePlan } from '../../core/focusCycle'
import type { TimerState } from '../../core/timer'

const MIN = 60_000

export const planOf = (c: Pick<ServerCycle, 'focus_minutes' | 'break_minutes'>): CyclePlan => ({
  focusMs: c.focus_minutes * MIN,
  breakMs: c.break_minutes * MIN,
})

/**
 * Converts a server focus cycle into the local timer used for display. The
 * timer's elapsed time is the position along the whole cycle timeline.
 * Server times are shifted into the browser's clock using the server's "now",
 * so a wrong computer clock doesn't break the countdown. Skipped break time
 * moves the position forward.
 */
export function cycleToTimer(c: ServerCycle, localNow: number): TimerState {
  const offset = c.server_now_ms - localNow // server clock - local clock
  const toLocal = (serverMs: number) => serverMs - offset
  const durationMs = cycleLengthMs(planOf(c))

  if (c.paused_at_ms !== null) {
    return {
      status: 'paused',
      durationMs,
      runningSince: null,
      accumulatedMs: Math.max(0, c.paused_at_ms - c.started_at_ms - c.paused_ms + c.skipped_ms),
    }
  }

  return {
    status: 'running',
    durationMs,
    // Shifting the start by paused/skipped time gives the same position.
    runningSince: toLocal(c.started_at_ms + c.paused_ms - c.skipped_ms),
    accumulatedMs: 0,
  }
}
