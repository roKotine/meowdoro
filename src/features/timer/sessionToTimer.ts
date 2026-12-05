import type { ServerSession } from '../../lib/api'
import type { TimerState } from '../../core/timer'

/**
 * Converts a server focus session into the local timer state used for
 * display. Server times are shifted into the browser's clock using the
 * server's "now", so a wrong computer clock doesn't break the countdown.
 */
export function sessionToTimer(s: ServerSession, localNow: number): TimerState {
  const offset = s.server_now_ms - localNow // server clock - local clock
  const toLocal = (serverMs: number) => serverMs - offset
  const durationMs = s.planned_minutes * 60_000

  if (s.paused_at_ms !== null) {
    return {
      mode: 'focus',
      status: 'paused',
      durationMs,
      runningSince: null,
      accumulatedMs: Math.max(0, s.paused_at_ms - s.started_at_ms - s.paused_ms),
    }
  }

  return {
    mode: 'focus',
    status: 'running',
    durationMs,
    // Shifting the start forward by the paused time gives the same elapsed.
    runningSince: toLocal(s.started_at_ms + s.paused_ms),
    accumulatedMs: 0,
  }
}
