import { spriteUrl } from '../../components/CatAvatar'
import type { FishDef } from '../../lib/api'

/** Where the sparkles twinkle (fractions of the icon) and their delays. */
const SPARKLES = [
  { x: 0.12, y: 0.2, d: 0 },
  { x: 0.78, y: 0.12, d: 0.6 },
  { x: 0.86, y: 0.68, d: 1.1 },
  { x: 0.22, y: 0.76, d: 0.35 },
  { x: 0.5, y: 0.04, d: 1.45 },
]

/**
 * A 32x32 fish or trash sprite. Shiny fish glow gold with pixel sparkles;
 * `hidden` shows a dark silhouette (not caught yet, in the diary).
 */
export function FishIcon({
  fish,
  shiny = false,
  hidden = false,
  size = 64,
}: {
  fish: FishDef
  shiny?: boolean
  hidden?: boolean
  size?: number
}) {
  const spark = Math.round((size * 5) / 32)
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <img
        src={spriteUrl(fish.sprite)}
        alt={hidden ? 'Not caught yet' : fish.name}
        draggable={false}
        className={`pixelated size-full select-none ${shiny ? 'shiny-glow' : ''} ${hidden ? 'opacity-25 brightness-0' : ''}`}
      />
      {shiny &&
        SPARKLES.map((s, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="sparkle pointer-events-none absolute"
            style={{
              left: s.x * size - spark / 2,
              top: s.y * size - spark / 2,
              width: spark,
              height: spark,
              animationDelay: `${s.d}s`,
            }}
          />
        ))}
    </div>
  )
}
