import type { Phase } from '../core/focusCycle'

/** How long before the end of a break the warning shows. */
export const BREAK_WARNING_MS = 30_000

/**
 * "BREAK ENDS IN 0:28" at the bottom of the screen, on every tab, so being sent
 * back to HOME (and having the fishing line reeled in) isn't a surprise.
 */
export function BreakEndingBanner({ phase, running }: { phase: Phase | null; running: boolean }) {
  if (!running || !phase || phase.kind !== 'break') return null
  const left = phase.lengthMs - phase.elapsedMs
  if (left > BREAK_WARNING_MS || left <= 0) return null
  const seconds = Math.ceil(left / 1000)

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-3" role="status" aria-live="polite">
      <div
        className="pixel-box font-pixel flex items-center gap-2 px-4 py-2 text-[11px] text-white"
        style={{ background: '#e8590c', textShadow: '1px 1px 0 #1e1b2e' }}
      >
        <span className={seconds <= 10 ? 'break-warn-blink' : ''}>⏰</span>
        BREAK ENDS IN 0:{String(seconds).padStart(2, '0')} · FOCUS TIME IS COMING!
      </div>
    </div>
  )
}
