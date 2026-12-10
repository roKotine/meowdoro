import type { Gain } from '../lib/useGains'

const COLORS = { coins: '#ffd23f', xp: '#9df59a', worms: '#ffa3c9' }
const LABELS = { coins: 'MEOWCOINS', xp: 'XP', worms: 'WORMS' }

/** Gold "+N MEOWCOINS" and light green "+N XP" that float up and fade. */
export function GainText({ gains, kind, className = '' }: { gains: Gain[]; kind?: Gain['kind']; className?: string }) {
  const shown = kind ? gains.filter((g) => g.kind === kind) : gains
  return (
    <div className={`pointer-events-none absolute flex flex-col items-center gap-0.5 ${className}`} aria-live="polite">
      {shown.map((g) => (
        <span
          key={g.id}
          className="gain-float font-pixel text-sm whitespace-nowrap"
          style={{ color: COLORS[g.kind], textShadow: '2px 2px 0 #1e1b2e, -1px -1px 0 #1e1b2e, 1px -1px 0 #1e1b2e, -1px 1px 0 #1e1b2e' }}
        >
          +{g.amount.toLocaleString()} {LABELS[g.kind]}
        </span>
      ))}
    </div>
  )
}
