import { describe, expect, it } from 'vitest'
import {
  CATCH_CHANNEL,
  FISH_ICON,
  sellPrice,
  sizeLabel,
  startFight,
  stepFight,
  weightFromRoll,
  type FightState,
  type FishTier,
} from './fishing'

describe('sellPrice', () => {
  it('is base + weight x rate, rounded', () => {
    expect(sellPrice(1, 1, 0.4, false)).toBe(1) // 1.4
    expect(sellPrice(1, 1, 3.5, false)).toBe(5) // 4.5 rounds up
    expect(sellPrice(6, 1.5, 7, false)).toBe(17) // 16.5
    expect(sellPrice(65, 2.5, 40, false)).toBe(165)
  })
  it('shiny is x10', () => {
    expect(sellPrice(65, 2.5, 40, true)).toBe(1650)
  })
  it('trash is worth nothing', () => {
    expect(sellPrice(0, 0, null, false)).toBe(0)
  })
})

describe('weightFromRoll', () => {
  it('maps 0 and 1 to min and max', () => {
    expect(weightFromRoll(2, 5, 0)).toBe(2)
    expect(weightFromRoll(2, 5, 1)).toBe(5)
  })
  it('leans small: a middle roll lands below the middle weight', () => {
    expect(weightFromRoll(0, 10, 0.5)).toBeLessThan(5)
  })
})

describe('sizeLabel', () => {
  it('top 10% of the range is HUGE, bottom 10% TINY', () => {
    expect(sizeLabel(39, 20, 40)).toBe('huge')
    expect(sizeLabel(38, 20, 40)).toBe('huge')
    expect(sizeLabel(30, 20, 40)).toBe('')
    expect(sizeLabel(21.5, 20, 40)).toBe('tiny')
  })
  it('trash has no size', () => {
    expect(sizeLabel(null, null, null)).toBe('')
  })
})

/** Seeded random so fights replay the same way. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

function play(tier: FishTier, strategy: (s: FightState) => boolean, seconds = 30): FightState {
  const rand = seeded(199982)
  let s = startFight(tier)
  for (let i = 0; i < seconds * 60 && s.result === 'fighting'; i++) s = stepFight(s, tier, strategy(s), 1 / 60, rand)
  return s
}

describe('stepFight', () => {
  it('doing nothing lets every tier above trash escape', () => {
    for (const tier of ['common', 'rare', 'ultra', 'epic', 'legendary'] as FishTier[]) {
      expect(play(tier, () => false).result).toBe('escaped')
    }
  })

  it('following the fish catches it, even a legendary', () => {
    // Aim the middle of the zone a little ahead of where the fish is going.
    const follow = (s: FightState) =>
      s.zoneY + s.zoneV * 0.3 + s.zone / 2 > s.fishY + (s.fishTarget - s.fishY) * 0.15 + FISH_ICON / 2
    for (const tier of ['trash', 'common', 'rare', 'ultra', 'epic', 'legendary'] as FishTier[]) {
      expect(play(tier, follow).result).toBe('caught')
    }
  })

  it('keeps the zone and the fish inside the channel', () => {
    const rand = seeded(7)
    let s = startFight('legendary')
    for (let i = 0; i < 600; i++) {
      s = stepFight(s, 'legendary', i % 90 < 45, 1 / 60, rand)
      if (s.result !== 'fighting') s = { ...s, result: 'fighting', progress: 0.5 }
      expect(s.zoneY).toBeGreaterThanOrEqual(0)
      expect(s.zoneY + s.zone).toBeLessThanOrEqual(CATCH_CHANNEL.h)
      expect(s.fishY).toBeGreaterThanOrEqual(0)
      expect(s.fishY + FISH_ICON).toBeLessThanOrEqual(CATCH_CHANNEL.h)
    }
  })

  it('starts with the zone around the fish, sized by the rod (branch rod: 30)', () => {
    const s = startFight('common')
    expect(s.zone).toBe(30)
    expect(s.inZone).toBe(true)
    expect(s.perfect).toBe(true)
  })

  it('bounces a little off the top while REEL is held', () => {
    const rand = seeded(3)
    let s = startFight('trash')
    let hitTop = false
    let bouncedDown = false
    for (let i = 0; i < 240; i++) {
      s = stepFight(s, 'trash', true, 1 / 60, rand)
      if (s.zoneY === 0) hitTop = true
      if (hitTop && s.zoneY > 0) bouncedDown = true
    }
    expect(hitTop).toBe(true)
    expect(bouncedDown).toBe(true)
  })

  it('perfect stays true only while the fish never leaves the zone', () => {
    const rand = seeded(5)
    let s = startFight('rare')
    for (let i = 0; i < 600 && s.result === 'fighting'; i++) s = stepFight(s, 'rare', false, 1 / 60, rand)
    expect(s.perfect).toBe(false)
  })
})

