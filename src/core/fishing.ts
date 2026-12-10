/**
 * Fishing rules shared by the UI.
 *
 * The server rolls every catch (supabase/migrations/007_fishing_and_todos.sql);
 * the price/size formulas here must match it and are only used for display.
 * The reel-bar fight is played in the browser: `stepFight` advances it.
 */

export type FishTier = 'trash' | 'common' | 'rare' | 'ultra' | 'epic' | 'legendary'
export type FishSize = '' | 'tiny' | 'huge'

export const TIER_ORDER: FishTier[] = ['trash', 'common', 'rare', 'ultra', 'epic', 'legendary']

export const TIER_LABELS: Record<FishTier, string> = {
  trash: 'TRASH',
  common: 'COMMON',
  rare: 'RARE',
  ultra: 'ULTRA',
  epic: 'EPIC',
  legendary: 'LEGENDARY',
}

/** Same colours as cosmetics; trash is grey. */
export const TIER_COLORS: Record<FishTier, string> = {
  trash: '#8a8f98',
  common: '#4caf50',
  rare: '#3b82f6',
  ultra: '#9b5de5',
  epic: '#ff5fb0',
  legendary: '#f5b700',
}

/** Shiny border/glow, and a darker gold that's readable as text on cream. */
export const SHINY_COLOR = '#ffd84a'
export const SHINY_TEXT = '#c48f00'

/** Sell price: round(base + weight x price per lb), x multiplier if shiny. */
export function sellPrice(basePrice: number, pricePerLb: number, weight: number | null, shiny: boolean, shinyMultiplier = 10) {
  const price = Math.round(basePrice + (weight ?? 0) * pricePerLb)
  return shiny ? price * shinyMultiplier : price
}

/** Weight from a 0-1 roll. curve > 1 makes small-mid fish more common. */
export function weightFromRoll(min: number, max: number, roll: number, curve = 1.5) {
  return Math.round((min + (max - min) * Math.pow(roll, curve)) * 100) / 100
}

/** HUGE = top 10% of the fish's weight range, TINY = bottom 10%. */
export function sizeLabel(weight: number | null, min: number | null, max: number | null, hugeAt = 0.9, tinyAt = 0.1): FishSize {
  if (weight === null || min === null || max === null || max <= min) return ''
  const pos = (weight - min) / (max - min)
  if (pos >= hugeAt) return 'huge'
  if (pos <= tinyAt) return 'tiny'
  return ''
}

export const formatLbs = (w: number) => `${w.toFixed(2)} LBS`

// -----------------------------------------------------------------------------
// The reel-bar fight. Units are pixels of the 24x128 reel_bar sprite.
// -----------------------------------------------------------------------------

/** Inside of the big left channel (where the fish and the catch zone move). */
export const CATCH_CHANNEL = { x: 4, y: 6, w: 11, h: 116 }
/** Inside of the thin right channel (the catch progress). */
export const PROGRESS_CHANNEL = { x: 17, y: 6, w: 3, h: 116 }
/** fish_icon_in_bar.png is 11x11. */
export const FISH_ICON = 11

/** The green catch zone comes from the rod (a 9px-wide sprite, centred in the channel). */
export interface CatchZone {
  height: number
  sprite: string
}
export const ROD_ZONES: Record<string, CatchZone> = {
  branch_rod: { height: 30, sprite: 'catch_zone_9x30.png' },
}
export const DEFAULT_ROD = 'branch_rod'
export const CATCH_ZONE_W = 9
export const rodZone = (rodId: string) => ROD_ZONES[rodId] ?? ROD_ZONES[DEFAULT_ROD]

export interface FightTuning {
  /** Top speed of the fish (px/s). */
  speed: number
  /** How long the fish rests between moves (s). */
  rest: [number, number]
  /** Chance that a move is a fast dart across the bar. */
  dart: number
  /** Progress gained per second while the fish is in the zone (1 = full bar). */
  fill: number
  /** Progress lost per second while it's out. */
  drain: number
}

export const FIGHT_TUNING: Record<FishTier, FightTuning> = {
  trash: { speed: 18, rest: [0.8, 2], dart: 0, fill: 0.4, drain: 0.12 },
  common: { speed: 42, rest: [0.4, 1.4], dart: 0.06, fill: 0.28, drain: 0.16 },
  rare: { speed: 56, rest: [0.3, 1.1], dart: 0.14, fill: 0.24, drain: 0.18 },
  ultra: { speed: 70, rest: [0.2, 0.9], dart: 0.22, fill: 0.2, drain: 0.2 },
  epic: { speed: 80, rest: [0.2, 0.8], dart: 0.28, fill: 0.17, drain: 0.2 },
  legendary: { speed: 92, rest: [0.15, 0.6], dart: 0.35, fill: 0.15, drain: 0.2 },
}

const GRAVITY = 260 // px/s^2 pulling the zone down
const LIFT = 560 // px/s^2 pushing it up while REEL is held
const MAX_ZONE_SPEED = 150
/** How much speed the zone keeps when it hits the top or bottom (a small bounce). */
const BOUNCE = 0.35
const START_PROGRESS = 0.3

export interface FightState {
  /** Height of the catch zone (from the rod). */
  zone: number
  /** Top of the catch zone, 0 = top of the channel. */
  zoneY: number
  zoneV: number
  /** Top of the fish icon. */
  fishY: number
  fishTarget: number
  fishSpeed: number
  /** Seconds the fish waits before its next move. */
  fishRest: number
  /** 0-1. Full = caught, empty = it got away. */
  progress: number
  inZone: boolean
  /** True while the fish has never left the zone: a perfect catch. */
  perfect: boolean
  result: 'fighting' | 'caught' | 'escaped'
}

export function startFight(tier: FishTier, zone = ROD_ZONES[DEFAULT_ROD].height): FightState {
  const t = FIGHT_TUNING[tier]
  const fishY = (CATCH_CHANNEL.h - FISH_ICON) / 2
  return {
    zone,
    // The zone starts around the fish, so a perfect catch is always possible.
    zoneY: Math.round(fishY + FISH_ICON / 2 - zone / 2),
    zoneV: 0,
    fishY,
    fishTarget: fishY,
    fishSpeed: t.speed,
    fishRest: 0.9, // a calm moment to get your bearings
    progress: START_PROGRESS,
    inZone: true,
    perfect: true,
    result: 'fighting',
  }
}

/** Advance the fight by dt seconds. `rand` returns 0-1 (Math.random in the game). */
export function stepFight(s: FightState, tier: FishTier, reeling: boolean, dt: number, rand: () => number): FightState {
  if (s.result !== 'fighting') return s
  const t = FIGHT_TUNING[tier]
  dt = Math.min(dt, 0.05) // a slow frame shouldn't teleport anything

  // Catch zone: rises while reeling, falls otherwise, bounces a little off the top and bottom.
  const zone = s.zone
  const bottom = CATCH_CHANNEL.h - zone
  let zoneV = s.zoneV + (reeling ? -LIFT + GRAVITY : GRAVITY) * dt
  zoneV = Math.max(-MAX_ZONE_SPEED, Math.min(MAX_ZONE_SPEED, zoneV))
  let zoneY = s.zoneY + zoneV * dt
  if (zoneY > bottom) {
    zoneY = bottom
    zoneV = zoneV > 0 ? -zoneV * BOUNCE : zoneV
  }
  if (zoneY < 0) {
    zoneY = 0
    zoneV = zoneV < 0 ? -zoneV * BOUNCE : zoneV
  }

  // Fish: rests, then swims to a new spot (sometimes a fast dart).
  const fishMax = CATCH_CHANNEL.h - FISH_ICON
  let { fishY, fishTarget, fishSpeed, fishRest } = s
  const diff = fishTarget - fishY
  if (Math.abs(diff) < 0.5) {
    fishRest -= dt
    if (fishRest <= 0) {
      const dart = rand() < t.dart
      if (dart) {
        // Dart to the far half of the bar.
        fishTarget = fishY > fishMax / 2 ? rand() * fishMax * 0.3 : fishMax * (0.7 + rand() * 0.3)
        fishSpeed = Math.min(t.speed * 1.7, MAX_ZONE_SPEED * 0.9)
      } else {
        // Anywhere in the bar, but at least a quarter of it away.
        let next = rand() * fishMax
        if (Math.abs(next - fishY) < fishMax * 0.25) next = fishY < fishMax / 2 ? next + fishMax * 0.4 : next - fishMax * 0.4
        fishTarget = Math.max(0, Math.min(fishMax, next))
        fishSpeed = t.speed * (0.6 + rand() * 0.5)
      }
      fishRest = t.rest[0] + rand() * (t.rest[1] - t.rest[0])
    }
  } else {
    // Ease in to the target so moves look like swimming, not sliding.
    const step = Math.sign(diff) * Math.min(Math.abs(diff), Math.max(fishSpeed * 0.25, Math.abs(diff) * 4) * dt, fishSpeed * dt)
    fishY += step
  }

  const fishMid = fishY + FISH_ICON / 2
  const inZone = fishMid >= zoneY && fishMid <= zoneY + zone
  const progress = Math.max(0, Math.min(1, s.progress + (inZone ? t.fill : -t.drain) * dt))
  const result = progress >= 1 ? 'caught' : progress <= 0 ? 'escaped' : 'fighting'

  return { zone, zoneY, zoneV, fishY, fishTarget, fishSpeed, fishRest, progress, inZone, perfect: s.perfect && inZone, result }
}
