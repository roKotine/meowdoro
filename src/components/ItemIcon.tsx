import type { CSSProperties } from 'react'
import { COSMETIC_LIFT, COSMETIC_LIFT_PX } from '../core/cosmetics'
import type { CatalogItem, UnusualEffect } from '../lib/api'
import { spriteUrl } from './CatAvatar'
import { UnusualEffectLayer } from './UnusualEffectLayer'

const COSMETIC = new Set(['hat', 'eyes', 'face', 'neck', 'body', 'wings'])
const GHOST = 'cats/basemeow.png'

/**
 * Picture of an item. Cosmetics are shown on a faint "ghost" cat so tiny
 * items (a mustache, a bell) still make sense. Wings sit behind the cat:
 * the cat's shape is cut out of them, so they don't show through the
 * see-through ghost.
 */
export function ItemIcon({
  item,
  effect = null,
  size = 128,
}: {
  item: CatalogItem
  effect?: UnusualEffect | null
  size?: number
}) {
  // Backgrounds (128x80) fill the width of the square, centred.
  if (item.category === 'background') {
    return (
      <div className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
        <img
          src={spriteUrl(item.sprite)}
          alt={item.name}
          draggable={false}
          className="pixelated w-full select-none"
          style={{ aspectRatio: '8 / 5' }}
        />
      </div>
    )
  }

  const isCosmetic = COSMETIC.has(item.category)
  const isWings = item.category === 'wings'

  let itemStyle: CSSProperties | undefined
  if (isCosmetic) itemStyle = { transform: COSMETIC_LIFT }
  if (isWings) {
    // The wings image is lifted, so push the cat-shaped hole back down to
    // where the (unlifted) ghost cat is.
    const mask = `url("${spriteUrl(GHOST)}") 0 ${(COSMETIC_LIFT_PX / 64) * size}px / 100% 100% no-repeat, linear-gradient(#000, #000)`
    itemStyle = {
      ...itemStyle,
      mask,
      WebkitMask: mask,
      maskComposite: 'exclude',
      WebkitMaskComposite: 'xor',
    }
  }

  const ghost = (
    <img
      src={spriteUrl(GHOST)}
      alt=""
      draggable={false}
      className="pixelated absolute inset-0 size-full opacity-20 grayscale"
    />
  )

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {effect && <UnusualEffectLayer effect={effect} size={size} part="back" />}
      {isCosmetic && !isWings && ghost}
      <img
        src={spriteUrl(item.sprite)}
        alt={item.name}
        draggable={false}
        className="pixelated absolute inset-0 size-full select-none"
        style={itemStyle}
      />
      {isWings && ghost}
      {effect && <UnusualEffectLayer effect={effect} size={size} part="front" />}
    </div>
  )
}
