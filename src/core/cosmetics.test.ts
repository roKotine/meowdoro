import { describe, expect, it } from 'vitest'
import { borderColor, buildLook, buildReel, pickWeighted, RARITY_COLORS } from './cosmetics'
import type { CatalogItem } from '../lib/api'

const item = (id: string, category: CatalogItem['category'], rarity: CatalogItem['rarity']): CatalogItem => ({
  id,
  category,
  name: id,
  rarity,
  sprite: `x/${id}.png`,
  shop_price: null,
  sort_order: 0,
})

const pool = [item('hat_chef', 'hat', 'common'), item('wings_angel', 'wings', 'rare'), item('wings_demon', 'wings', 'legendary')]

describe('pickWeighted', () => {
  const odds = [
    { rarity: 'common', chance: 65.2 },
    { rarity: 'rare', chance: 20 },
    { rarity: 'legendary', chance: 1.8 },
  ]
  it('maps the roll onto the cumulative odds', () => {
    expect(pickWeighted(odds, () => 0).rarity).toBe('common')
    expect(pickWeighted(odds, () => 0.74).rarity).toBe('common') // 0.74*87 = 64.4
    expect(pickWeighted(odds, () => 0.76).rarity).toBe('rare') // 66.1
    expect(pickWeighted(odds, () => 0.999).rarity).toBe('legendary')
  })

  it('roughly matches the odds over many rolls', () => {
    let seed = 42
    const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    const counts: Record<string, number> = {}
    for (let i = 0; i < 100_000; i++) {
      const r = pickWeighted(odds, rng).rarity
      counts[r] = (counts[r] ?? 0) + 1
    }
    expect(counts.common / 100_000).toBeCloseTo(65.2 / 87, 1)
    expect(counts.legendary / 100_000).toBeCloseTo(1.8 / 87, 1)
  })
})

describe('buildReel', () => {
  it('puts the server result at the win index and fills the rest from the pool', () => {
    const winner = { item: pool[2], effect: 'flaming' as const }
    const reel = buildReel({
      winner,
      pool,
      odds: [
        { rarity: 'common', chance: 65.2 },
        { rarity: 'rare', chance: 20 },
        { rarity: 'legendary', chance: 1.8 },
        { rarity: 'epic', chance: 3 }, // no epic items in this pool -> ignored
      ],
      length: 60,
      winIndex: 50,
    })
    expect(reel).toHaveLength(60)
    expect(reel[50]).toBe(winner)
    expect(reel.every((c) => pool.includes(c.item))).toBe(true)
    expect(reel.filter((_, i) => i !== 50).every((c) => c.effect === null)).toBe(true)
  })
})

describe('buildLook', () => {
  it('maps equipped items to sprites and collects unusual effects', () => {
    const look = buildLook(
      [
        { slot: 'hat', item_id: 'hat_chef', effect: 'shadow_ball' },
        { slot: 'wings', item_id: 'wings_demon', effect: '' },
        { slot: 'eyes', item_id: 'missing_item', effect: '' },
      ],
      pool,
    )
    expect(look.cosmetics).toEqual({ hat: 'x/hat_chef.png', wings: 'x/wings_demon.png' })
    expect(look.effects).toEqual(['shadow_ball'])
    expect(look.background).toBeNull()
  })

  it('keeps the background apart from the cat layers', () => {
    const bg = item('bg_sky_polka', 'background', 'bg_colour')
    const look = buildLook([{ slot: 'background', item_id: 'bg_sky_polka', effect: '' }], [...pool, bg])
    expect(look.background).toBe('x/bg_sky_polka.png')
    expect(look.cosmetics).toEqual({})
  })
})

describe('borderColor', () => {
  it('uses red for unusual, otherwise the rarity colour', () => {
    expect(borderColor('common', 'flaming')).toBe(RARITY_COLORS.unusual)
    expect(borderColor('legendary', '')).toBe(RARITY_COLORS.legendary)
  })
})
