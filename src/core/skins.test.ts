import { describe, expect, it } from 'vitest'
import { BASE_CLOCK, BASE_XP_BAR, clockSkin, equippedSkins, handCells, ringCells, xpBarSkin } from './skins'

describe('skins', () => {
  it('falls back to the base skins', () => {
    expect(clockSkin(null)).toBe(BASE_CLOCK)
    expect(clockSkin('nope')).toBe(BASE_CLOCK)
    expect(xpBarSkin(undefined)).toBe(BASE_XP_BAR)
    expect(equippedSkins([])).toEqual({ clock: BASE_CLOCK, xpBar: BASE_XP_BAR })
  })

  it('reads equipped clock and xp bar', () => {
    const s = equippedSkins([
      { slot: 'clock', item_id: 'clock_forest', effect: '' },
      { slot: 'xp_bar', item_id: 'xpbar_golden', effect: '' },
      { slot: 'hat', item_id: 'hat_chef', effect: '' },
    ])
    expect(s.clock.sprite).toBe('clocks/forest.png')
    expect(s.xpBar.fill).toBe('xp-bars/golden-fill.png')
  })
})

describe('clock pixels', () => {
  it('ring is empty at 0, full at 1, and grows with progress', () => {
    expect(ringCells(0, 32, 35)).toHaveLength(0)
    const full = ringCells(1, 32, 35).length
    const half = ringCells(0.5, 32, 35).length
    expect(full).toBeGreaterThan(40)
    expect(half).toBeGreaterThan(full * 0.4)
    expect(half).toBeLessThan(full * 0.6)
  })

  it('first quarter of the ring is in the top-right', () => {
    for (const [x, y] of ringCells(0.25, 32, 35)) {
      expect(x).toBeGreaterThanOrEqual(32)
      expect(y).toBeLessThanOrEqual(35)
    }
  })

  it('hand points up at 0 and right at a quarter', () => {
    const up = handCells(0, 32, 35)
    expect(up.every(([x]) => x === 32)).toBe(true)
    expect(Math.min(...up.map(([, y]) => y))).toBe(24)
    const right = handCells(0.25, 32, 35)
    expect(right.every(([, y]) => y === 35)).toBe(true)
    expect(Math.max(...right.map(([x]) => x))).toBe(43)
  })
})
