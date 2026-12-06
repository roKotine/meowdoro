import type { CatalogItem, UnusualEffect } from '../lib/api'
import { spriteUrl } from './CatAvatar'
import { UnusualEffectLayer } from './UnusualEffectLayer'

const COSMETIC = new Set(['hat', 'eyes', 'face', 'neck', 'body', 'wings'])

/**
 * Picture of an item. Cosmetics are shown on a faint "ghost" cat so tiny
 * items (a mustache, a bell) still make sense; wings go behind it.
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
  const isCosmetic = COSMETIC.has(item.category)
  const ghost = (
    <img
      src={spriteUrl('cats/basemeow.png')}
      alt=""
      draggable={false}
      className="pixelated absolute inset-0 size-full opacity-20 grayscale"
    />
  )
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {isCosmetic && item.category !== 'wings' && ghost}
      <img
        src={spriteUrl(item.sprite)}
        alt={item.name}
        draggable={false}
        className="pixelated absolute inset-0 size-full select-none"
      />
      {isCosmetic && item.category === 'wings' && ghost}
      {effect && <UnusualEffectLayer effect={effect} size={size} />}
    </div>
  )
}
