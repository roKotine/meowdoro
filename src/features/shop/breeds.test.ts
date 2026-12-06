import { describe, expect, it } from 'vitest'
import { BASE_CAT, breedSprite } from './breeds'
import type { CatalogItem } from '../../lib/api'

const catalog: CatalogItem[] = [
  { id: 'breed_calico', category: 'breed', name: 'Calico', rarity: null, sprite: 'cats/calico.png', shop_price: 150, sort_order: 10 },
]

describe('breedSprite', () => {
  it('uses the base cat when nothing is equipped', () => {
    expect(breedSprite(null, catalog)).toBe(BASE_CAT.sprite)
  })

  it('uses the equipped breed sprite', () => {
    expect(breedSprite('breed_calico', catalog)).toBe('cats/calico.png')
  })

  it('falls back to the base cat if the catalog has not loaded yet', () => {
    expect(breedSprite('breed_calico', [])).toBe(BASE_CAT.sprite)
  })
})
