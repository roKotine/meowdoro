import type { CatalogItem } from '../../lib/api'

/** The default cat every player has. Not an item - it's what "no breed" looks like. */
export const BASE_CAT = { name: 'Basemeow', sprite: 'cats/basemeow.png' } as const

/** Sprite for the player's equipped breed, falling back to the base cat. */
export function breedSprite(equippedBreed: string | null | undefined, catalog: CatalogItem[]): string {
  if (!equippedBreed) return BASE_CAT.sprite
  return catalog.find((i) => i.id === equippedBreed)?.sprite ?? BASE_CAT.sprite
}

/** Shop sections, in display order. A section only shows if it has items for sale. */
export const SHOP_CATEGORIES: { category: CatalogItem['category']; label: string }[] = [
  { category: 'breed', label: 'CAT BREEDS' },
  { category: 'hat', label: 'HATS' },
  { category: 'face', label: 'FACE ITEMS' },
  { category: 'shirt', label: 'SHIRTS' },
  { category: 'wings', label: 'WINGS' },
  { category: 'background', label: 'BACKGROUNDS' },
  { category: 'title', label: 'TITLES' },
]
