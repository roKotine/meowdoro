import { COSMETIC_LIFT, LAYER_ORDER } from '../core/cosmetics'
import type { CosmeticSlot, UnusualEffect } from '../lib/api'
import { UnusualEffectLayer } from './UnusualEffectLayer'

/**
 * Layered cat avatar (design doc section 1).
 *
 * Every layer is a 64x64 PNG with the item drawn exactly where it sits on
 * the cat; cosmetic layers are lifted by COSMETIC_LIFT_PX to line up.
 * Order (back to front): effects (far side), wings, cat, body, neck, face,
 * eyes, hat, effects (near side).
 */

const SPRITE_SIZE = 64

interface Props {
  /** Breed sprite, path under public/sprites. */
  body?: string
  /** Sprite per worn cosmetic slot. */
  equipped?: Partial<Record<CosmeticSlot, string>>
  effects?: UnusualEffect[]
  /** Whole-number scale keeps pixel art crisp. */
  scale?: number
  className?: string
}

export const spriteUrl = (path: string) => `${import.meta.env.BASE_URL}sprites/${path}`

export function CatAvatar({ body = 'cats/basemeow.png', equipped = {}, effects = [], scale = 3, className = '' }: Props) {
  const size = SPRITE_SIZE * scale
  return (
    <div className={`relative ${className}`} style={{ width: size, height: size }}>
      {effects.map((fx) => (
        <UnusualEffectLayer key={fx} effect={fx} size={size} part="back" />
      ))}
      {LAYER_ORDER.map((layer) => {
        const src = layer === 'cat' ? body : equipped[layer]
        if (!src) return null
        return (
          <img
            key={layer}
            src={spriteUrl(src)}
            alt={layer === 'cat' ? 'Your cat' : ''}
            draggable={false}
            className="pixelated absolute inset-0 h-full w-full select-none"
            style={layer === 'cat' ? undefined : { transform: COSMETIC_LIFT }}
          />
        )
      })}
      {effects.map((fx) => (
        <UnusualEffectLayer key={fx} effect={fx} size={size} part="front" />
      ))}
    </div>
  )
}
