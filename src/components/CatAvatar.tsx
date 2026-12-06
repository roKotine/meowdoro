/**
 * Layered cat avatar (design doc section 1).
 *
 * Every layer is a PNG with the SAME canvas size as the base cat (64x64),
 * with the cosmetic drawn in the right place. Layers are simply stacked,
 * so no per-item offsets are needed.
 *
 * Layer order (back to front): wings, body, shirt, face, hat, effect.
 */

export type CosmeticSlot = 'wings' | 'shirt' | 'face' | 'hat'

const LAYER_ORDER: (CosmeticSlot | 'body')[] = ['wings', 'body', 'shirt', 'face', 'hat']

const SPRITE_SIZE = 64

interface Props {
  /** Path under public/sprites, e.g. "cats/basemeow.png". */
  body?: string
  equipped?: Partial<Record<CosmeticSlot, string>>
  /** Whole-number scale keeps pixel art crisp. */
  scale?: number
  className?: string
}

const spriteUrl = (path: string) => `${import.meta.env.BASE_URL}sprites/${path}`

export function CatAvatar({ body = 'cats/basemeow.png', equipped = {}, scale = 3, className = '' }: Props) {
  const size = SPRITE_SIZE * scale
  return (
    <div className={`relative ${className}`} style={{ width: size, height: size }}>
      {LAYER_ORDER.map((slot) => {
        const src = slot === 'body' ? body : equipped[slot]
        if (!src) return null
        return (
          <img
            key={slot}
            src={spriteUrl(src)}
            alt={slot === 'body' ? 'Your cat' : ''}
            draggable={false}
            className="pixelated absolute inset-0 h-full w-full select-none"
          />
        )
      })}
    </div>
  )
}
