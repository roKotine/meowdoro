/**
 * Clock and XP bar skins.
 *
 * Which skins exist (names, prices) lives in the database `items` table.
 * This file holds the art details the database doesn't know: each clock's
 * accent colour and where its face centre is, measured from the sprites.
 * Nothing equipped = the base skin every player starts with.
 */
import type { EquippedEntry } from '../lib/api'

export interface ClockSkin {
  sprite: string
  /** Middle ball + progress ring colour. */
  color: string
  /** Centre pixel of the clock face on the 64x64 sprite. */
  center: { x: number; y: number }
}

export interface XpBarSkin {
  frame: string
  fill: string
}

const clock = (name: string, color: string, centerY: number): ClockSkin => ({
  sprite: `clocks/${name}.png`,
  color,
  center: { x: 32, y: centerY },
})

export const BASE_CLOCK = clock('base', '#f97316', 35)

const CLOCKS: Record<string, ClockSkin> = {
  clock_ancient_stone: clock('ancient_stone', '#52c949', 35), // light green
  clock_forest: clock('forest', '#2f8a3e', 36), // dark green
  clock_celestial: clock('celestial', '#a78bfa', 36), // light purple
  clock_golden: clock('golden', '#2563eb', 36), // blue
  clock_steampunk: clock('steampunk', '#c2621a', 36), // dark orange
}

const xpBar = (name: string): XpBarSkin => ({ frame: `xp-bars/${name}-frame.png`, fill: `xp-bars/${name}-fill.png` })

export const BASE_XP_BAR = xpBar('base')

const XP_BARS: Record<string, XpBarSkin> = {
  xpbar_ancient_stone: xpBar('ancient_stone'),
  xpbar_forest: xpBar('forest'),
  xpbar_celestial: xpBar('celestial'),
  xpbar_golden: xpBar('golden'),
  xpbar_steampunk: xpBar('steampunk'),
}

export const clockSkin = (itemId: string | null | undefined): ClockSkin =>
  (itemId && CLOCKS[itemId]) || BASE_CLOCK

export const xpBarSkin = (itemId: string | null | undefined): XpBarSkin =>
  (itemId && XP_BARS[itemId]) || BASE_XP_BAR

/** The player's worn skins, falling back to the base ones. */
export function equippedSkins(equipped: EquippedEntry[]) {
  return {
    clock: clockSkin(equipped.find((e) => e.slot === 'clock')?.item_id),
    xpBar: xpBarSkin(equipped.find((e) => e.slot === 'xp_bar')?.item_id),
  }
}

// -----------------------------------------------------------------------------
// Pixel geometry for the clock: everything is drawn on the sprite's own
// 64x64 grid so the hand and ring look like part of the pixel art.
// -----------------------------------------------------------------------------

export type Cell = [x: number, y: number]

/** Angle of a cell around the centre, 0 at 12 o'clock, clockwise, in [0, 1). */
function turnOf(dx: number, dy: number): number {
  const t = Math.atan2(dx, -dy) / (2 * Math.PI)
  return t < 0 ? t + 1 : t
}

/** Cells of the progress ring that are filled at `progress` (0..1). */
export function ringCells(progress: number, cx: number, cy: number, inner = 9.5, outer = 12): Cell[] {
  const p = Math.min(1, Math.max(0, progress))
  if (p === 0) return []
  const cells: Cell[] = []
  const r = Math.ceil(outer)
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy)
      if (d < inner || d >= outer) continue
      if (p >= 1 || turnOf(dx, dy) < p) cells.push([cx + dx, cy + dy])
    }
  }
  return cells
}

/** Cells of a hand pointing at `turn` (0..1, 0 = 12 o'clock). */
export function handCells(turn: number, cx: number, cy: number, length = 11, thickness = 0.75): Cell[] {
  const a = turn * 2 * Math.PI
  const ux = Math.sin(a)
  const uy = -Math.cos(a)
  const cells: Cell[] = []
  const r = Math.ceil(length) + 1
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const along = dx * ux + dy * uy
      if (along < 0 || along > length) continue
      const across = Math.abs(dx * uy - dy * ux)
      if (across <= thickness) cells.push([cx + dx, cy + dy])
    }
  }
  return cells
}
