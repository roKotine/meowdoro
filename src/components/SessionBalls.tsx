import { SESSIONS_PER_CYCLE } from '../core/rewards'
import { spriteUrl } from './CatAvatar'

/** The 3 focus balls: green = completed, orange = in progress, grey = not yet. */
export function SessionBalls({ completed, current }: { completed: number; current: number | null }) {
  return (
    <div
      className="flex items-center justify-center gap-3"
      role="img"
      aria-label={`${completed} of ${SESSIONS_PER_CYCLE} sessions completed`}
    >
      {Array.from({ length: SESSIONS_PER_CYCLE }, (_, i) => (
        <img
          key={i}
          src={spriteUrl(`ui/ball-${i < completed ? 'done' : i === current ? 'current' : 'empty'}.png`)}
          alt=""
          draggable={false}
          className="pixelated size-6 select-none"
        />
      ))}
    </div>
  )
}
