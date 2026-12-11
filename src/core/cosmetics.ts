/**
 * Cosmetic types, rarity styling, outfit building and the case-opening reel.
 * Pure functions only (no React, no network) so they're easy to test.
 *
 * NOTE: the actual box roll happens on the SERVER (open_box). The reel here
 * is only decoration around the result the server already decided.
 */
import type { CatalogItem, CosmeticSlot, EquippedEntry, Rarity, UnusualEffect } from '../lib/api'

/** Cosmetic types, in the order the inventory shows them. One item per type. */
export const COSMETIC_SLOTS: { slot: CosmeticSlot; label: string }[] = [
  { slot: 'hat', label: 'HATS' },
  { slot: 'eyes', label: 'EYES' },
  { slot: 'face', label: 'FACE' },
  { slot: 'neck', label: 'NECK' },
  { slot: 'body', label: 'BODY' },
  { slot: 'wings', label: 'WINGS' },
]

/** Drawing order, back to front. 'cat' is the breed sprite itself. */
/**
 * The cosmetic sprites were drawn a little low for Basemeow, so every
 * cosmetic layer is lifted this many sprite pixels (of 64). Change this one
 * number to nudge all cosmetics up/down.
 */
export const COSMETIC_LIFT_PX = 2

/** CSS transform that lifts a cosmetic layer by COSMETIC_LIFT_PX. */
export const COSMETIC_LIFT = `translateY(-${(COSMETIC_LIFT_PX / 64) * 100}%)`

export const LAYER_ORDER: (CosmeticSlot | 'cat')[] = ['wings', 'cat', 'body', 'neck', 'face', 'eyes', 'hat']

export const RARITY_COLORS: Record<Rarity | 'unusual', string> = {
  common: '#4caf50', // green
  rare: '#3b82f6', // blue
  ultra: '#9b5de5', // purple
  epic: '#ff5fb0', // pink
  legendary: '#f5b700', // gold
  bg_colour: '#4caf50', // green
  bg_art: '#3b82f6', // blue
  bg_animated: '#ff5fb0', // pink
  unusual: '#e53935', // red
}

export const RARITY_LABELS: Record<Rarity, string> = {
  common: 'COMMON',
  rare: 'RARE',
  ultra: 'ULTRA',
  epic: 'EPIC',
  legendary: 'LEGENDARY',
  bg_colour: 'STATIC COLOUR',
  bg_art: 'STATIC ART',
  bg_animated: 'ANIMATED',
}

export const EFFECT_LABELS: Record<UnusualEffect, string> = {
  flaming: 'FLAMING',
  shadow_ball: 'SHADOW BALL',
}

/** Border colour for an item card: Unusual (red) beats the base rarity. */
export function borderColor(rarity: Rarity | null, effect: UnusualEffect | '' | null | undefined): string {
  if (effect) return RARITY_COLORS.unusual
  return rarity ? RARITY_COLORS[rarity] : 'var(--line)'
}

export interface Look {
  /** Sprite per worn slot. */
  cosmetics: Partial<Record<CosmeticSlot, string>>
  /** Unusual effects currently worn (no duplicates). */
  effects: UnusualEffect[]
  /** Background sprite behind the cat (Home + inventory only), or null. */
  background: string | null
}

/** Turns the equipped rows into sprites + effects for the cat avatar. */
export function buildLook(equipped: EquippedEntry[], catalog: CatalogItem[]): Look {
  const cosmetics: Look['cosmetics'] = {}
  const effects = new Set<UnusualEffect>()
  let background: string | null = null
  for (const e of equipped) {
    if (e.slot === 'clock' || e.slot === 'xp_bar') continue
    const item = catalog.find((i) => i.id === e.item_id)
    if (!item) continue
    if (e.slot === 'background') {
      background = item.sprite
      continue
    }
    cosmetics[e.slot] = item.sprite
    if (e.effect) effects.add(e.effect)
  }
  return { cosmetics, effects: [...effects], background }
}

/** Picks a rarity using percentage weights. rng() must return [0, 1). */
export function pickWeighted<T extends { chance: number }>(options: T[], rng: () => number): T {
  const total = options.reduce((sum, o) => sum + o.chance, 0)
  let roll = rng() * total
  for (const o of options) {
    roll -= o.chance
    if (roll < 0) return o
  }
  return options[options.length - 1]
}

export interface ReelCard {
  item: CatalogItem
  effect: UnusualEffect | null
}

/**
 * Builds the strip of cards for the spinning animation. Filler cards follow
 * the box odds so the reel "looks" right; the winning card (from the server)
 * is placed at winIndex, where the reel will stop.
 */
export function buildReel(opts: {
  winner: ReelCard
  pool: CatalogItem[]
  odds: { rarity: Rarity; chance: number }[]
  length: number
  winIndex: number
  rng?: () => number
}): ReelCard[] {
  const { winner, pool, length, winIndex, rng = Math.random } = opts
  const odds = opts.odds.filter((o) => pool.some((i) => i.rarity === o.rarity))
  const reel: ReelCard[] = []
  for (let i = 0; i < length; i++) {
    if (i === winIndex) {
      reel.push(winner)
      continue
    }
    const rarity = odds.length ? pickWeighted(odds, rng).rarity : null
    const choices = pool.filter((p) => p.rarity === rarity)
    const list = choices.length ? choices : pool
    reel.push({ item: list[Math.floor(rng() * list.length)], effect: null })
  }
  return reel
}
