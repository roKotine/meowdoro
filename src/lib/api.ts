/**
 * Thin typed wrappers around the Supabase database functions defined in
 * supabase/migrations. The server decides all rewards and purchases;
 * these only ask.
 */
import { supabase } from './supabase'
import type { FishSize, FishTier } from '../core/fishing'
import type { FocusSummary } from '../core/rewards'

export interface Profile {
  id: string
  username: string
  coins: number
  total_xp: number
  total_focus_minutes: number
  /** Wiggly Worms: 1 is used per cast. */
  bait: number
  /** Equipped breed item id, or null for the default base cat. */
  equipped_breed: string | null
}

export type CosmeticSlot = 'hat' | 'eyes' | 'face' | 'neck' | 'body' | 'wings'
/** Skins for the timer clock and the XP bar (bought once, one of each worn). */
export type SkinSlot = 'clock' | 'xp_bar'
export type EquipSlot = CosmeticSlot | SkinSlot | 'background'
export type ItemCategory = 'breed' | 'box' | CosmeticSlot | SkinSlot | 'background' | 'title'
export type Rarity = 'common' | 'rare' | 'ultra' | 'epic' | 'legendary' | BgRarity
/** Background rarities (Alpha BG Box). */
export type BgRarity = 'bg_colour' | 'bg_art' | 'bg_animated'
/** Unusual effects. '' in the database = a normal (non-Unusual) item. */
export type UnusualEffect = 'flaming' | 'shadow_ball'

/** An entry in the item catalog (public, read-only). */
export interface CatalogItem {
  id: string
  category: ItemCategory
  name: string
  rarity: Rarity | null
  /** Path under public/sprites/. */
  sprite: string
  /** Price in the shop, or null if not sold there. */
  shop_price: number | null
  sort_order: number
}

export interface InventoryEntry {
  item_id: string
  quantity: number
  /** '' for normal items, otherwise the Unusual effect. */
  effect: UnusualEffect | ''
  acquired_at: string
  /** False until it's been equipped once: shows a NEW tag. */
  equipped_once: boolean
}

export interface EquippedEntry {
  slot: EquipSlot
  item_id: string
  effect: UnusualEffect | ''
}

/** Everything about gacha boxes the shop needs to show (public data). */
export interface GachaData {
  boxes: { item_id: string; open_sprite: string; unusual_chance: number }[]
  odds: { box_id: string; rarity: Rarity; chance: number }[]
  drops: { box_id: string; item_id: string }[]
  rarities: { id: Rarity; label: string; sort_order: number; duplicate_coins: number }[]
}

/** Result of opening a box (decided by the server). */
export interface OpenResult {
  item_id: string
  rarity: Rarity
  effect: UnusualEffect | null
  duplicate: boolean
  duplicate_coins: number
  boxes_left: number
}

/** A focus cycle (3 sessions + breaks) as reported by the server (times in epoch ms). */
export interface ServerCycle {
  id: number
  focus_minutes: number
  break_minutes: number
  started_at_ms: number
  paused_at_ms: number | null
  paused_ms: number
  skipped_ms: number
  server_now_ms: number
  /** Set once the cycle has ended; waiting to be claimed. */
  summary: FocusSummary | null
}

// ---- Fishing ---------------------------------------------------------------

export interface FishDef {
  id: string
  tier: FishTier
  name: string
  sprite: string
  location: string
  /** lbs; null for trash. */
  min_weight: number | null
  max_weight: number | null
  sort_order: number
}

export interface FishTierDef {
  id: FishTier
  label: string
  sort_order: number
  base_price: number
  price_per_lb: number
  xp: number
}

export interface RodDef {
  id: string
  name: string
  sprite: string
  /** Chance (%) of each tier. */
  odds: Partial<Record<FishTier, number>>
}

export interface FishingSettings {
  shiny_chance: number
  shiny_multiplier: number
  bait_price: number
  bait_pack_size: number
  bait_pack_price: number
}

/** Public fishing catalog: fish, tiers, rods + odds, settings. */
export interface FishingData {
  fish: FishDef[]
  tiers: FishTierDef[]
  rods: RodDef[]
  settings: FishingSettings
}

/** A fish (or trash) in the player's bucket. */
export interface CaughtFish {
  id: number
  fish_id: string
  weight: number | null
  size: FishSize
  shiny: boolean
  price: number
  /** Caught without the fish ever leaving the zone. */
  perfect: boolean
  /** Locked fish are never sold. */
  locked: boolean
  caught_at: string
}

export interface FishRecord {
  fish_id: string
  caught: number
  shiny_caught: number
  best_weight: number | null
}

/** What cast_line tells the player: when it bites and how hard it fights. */
export interface CastResult {
  bite_ms: number
  tier: FishTier
  /** Worms left after this cast. */
  bait: number
}

export interface ReelInResult {
  /** The worm came back (nothing had bitten yet, or focus time started). */
  refunded: boolean
  bait: number
}

export interface BuyBaitResult {
  bait: number
  coins: number
  bought: number
}

export interface LandResult {
  id: number
  fish_id: string
  weight: number | null
  size: FishSize
  shiny: boolean
  price: number
  xp: number
  perfect: boolean
  new_fish: boolean
  new_record: boolean
}

export interface SellResult {
  sold: number
  coins_earned: number
  coins: number
}

export interface Todo {
  id: number
  text: string
  done: boolean
  created_at: string
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(error.message)
  return data as T
}

export const api = {
  async getProfile(userId: string): Promise<Profile> {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, coins, total_xp, total_focus_minutes, bait, equipped_breed')
      .eq('id', userId)
      .single()
    if (error) throw new Error(error.message)
    return data
  },

  async getInventory(): Promise<InventoryEntry[]> {
    // Row level security already limits this to the logged-in player.
    const { data, error } = await supabase.from('inventory').select('item_id, quantity, effect, acquired_at, equipped_once')
    if (error) throw new Error(error.message)
    return data
  },

  async getEquipped(): Promise<EquippedEntry[]> {
    const { data, error } = await supabase.from('equipped').select('slot, item_id, effect')
    if (error) throw new Error(error.message)
    return data as EquippedEntry[]
  },

  async getGachaData(): Promise<GachaData> {
    const [boxes, odds, drops, rarities] = await Promise.all([
      supabase.from('boxes').select('item_id, open_sprite, unusual_chance'),
      supabase.from('box_odds').select('box_id, rarity, chance'),
      supabase.from('box_drops').select('box_id, item_id'),
      supabase.from('rarities').select('id, label, sort_order, duplicate_coins').order('sort_order'),
    ])
    const failed = [boxes, odds, drops, rarities].find((r) => r.error)
    if (failed?.error) throw new Error(failed.error.message)
    return {
      boxes: (boxes.data ?? []).map((b) => ({ ...b, unusual_chance: Number(b.unusual_chance) })),
      odds: (odds.data ?? []).map((o) => ({ ...o, chance: Number(o.chance) })) as GachaData['odds'],
      drops: drops.data ?? [],
      rarities: (rarities.data ?? []) as GachaData['rarities'],
    }
  },

  async getCatalog(): Promise<CatalogItem[]> {
    const { data, error } = await supabase
      .from('items')
      .select('id, category, name, rarity, sprite, shop_price, sort_order')
      .eq('active', true)
      .order('sort_order')
    if (error) throw new Error(error.message)
    return data as CatalogItem[]
  },

  isUsernameAvailable: (username: string) => rpc<boolean>('is_username_available', { p_username: username }),

  getFocusCycle: () => rpc<ServerCycle | null>('get_focus_cycle'),
  startFocusCycle: (focusMinutes: number, breakMinutes: number) =>
    rpc<ServerCycle>('start_focus_cycle', { p_focus_minutes: focusMinutes, p_break_minutes: breakMinutes }),
  pauseFocusCycle: () => rpc<ServerCycle | null>('pause_focus_cycle'),
  resumeFocusCycle: () => rpc<ServerCycle | null>('resume_focus_cycle'),
  skipBreak: () => rpc<ServerCycle | null>('skip_break'),
  endFocusCycle: () => rpc<ServerCycle | null>('end_focus_cycle'),
  claimFocusCycle: () => rpc<FocusSummary | null>('claim_focus_cycle'),

  buyShopItem: (itemId: string, quantity = 1) =>
    rpc<{ item_id: string; quantity: number; coins: number }>('buy_shop_item', { p_item_id: itemId, p_quantity: quantity }),
  openBox: (boxId: string) => rpc<OpenResult>('open_box', { p_box_id: boxId }),
  /** itemId null = take off whatever is in that slot. */
  equipCosmetic: (slot: EquipSlot, itemId: string | null, effect: UnusualEffect | '' = '') =>
    rpc<unknown>('equip_cosmetic', { p_slot: slot, p_item_id: itemId, p_effect: effect }),
  /** Pass null to switch back to the base cat. */
  equipBreed: (itemId: string | null) => rpc<{ equipped_breed: string | null }>('equip_breed', { p_item_id: itemId }),

  // ---- Fishing ----
  async getFishingData(): Promise<FishingData> {
    const [fish, tiers, rods, odds, settings] = await Promise.all([
      supabase.from('fish').select('id, tier, name, sprite, location, min_weight, max_weight, sort_order').eq('active', true).order('sort_order'),
      supabase.from('fish_tiers').select('id, label, sort_order, base_price, price_per_lb, xp').order('sort_order'),
      supabase.from('rods').select('id, name, sprite').order('sort_order'),
      supabase.from('rod_odds').select('rod_id, tier, chance'),
      supabase.from('fishing_settings').select('shiny_chance, shiny_multiplier, bait_price, bait_pack_size, bait_pack_price').limit(1).maybeSingle(),
    ])
    const failed = [fish, tiers, rods, odds, settings].find((r) => r.error)
    if (failed?.error) throw new Error(failed.error.message)
    return {
      fish: (fish.data ?? []).map((f) => ({ ...f, min_weight: num(f.min_weight), max_weight: num(f.max_weight) })) as FishDef[],
      tiers: (tiers.data ?? []).map((t) => ({ ...t, price_per_lb: Number(t.price_per_lb) })) as FishTierDef[],
      rods: (rods.data ?? []).map((r) => ({
        ...r,
        odds: Object.fromEntries((odds.data ?? []).filter((o) => o.rod_id === r.id).map((o) => [o.tier, Number(o.chance)])),
      })),
      settings: {
        shiny_chance: Number(settings.data?.shiny_chance ?? 0.001),
        shiny_multiplier: Number(settings.data?.shiny_multiplier ?? 10),
        bait_price: Number(settings.data?.bait_price ?? 12),
        bait_pack_size: Number(settings.data?.bait_pack_size ?? 10),
        bait_pack_price: Number(settings.data?.bait_pack_price ?? 100),
      },
    }
  },

  async getCaughtFish(): Promise<CaughtFish[]> {
    const { data, error } = await supabase
      .from('caught_fish')
      .select('id, fish_id, weight, size, shiny, price, perfect, locked, caught_at')
      .order('caught_at', { ascending: false })
    if (error) throw new Error(error.message)
    return (data ?? []).map((f) => ({ ...f, weight: num(f.weight) })) as CaughtFish[]
  },

  async getFishRecords(): Promise<FishRecord[]> {
    const { data, error } = await supabase.from('fish_records').select('fish_id, caught, shiny_caught, best_weight')
    if (error) throw new Error(error.message)
    return (data ?? []).map((r) => ({ ...r, best_weight: num(r.best_weight) }))
  },

  castLine: () => rpc<CastResult>('cast_line'),
  landFish: async (perfect: boolean) => {
    const r = await rpc<LandResult>('land_fish', { p_perfect: perfect })
    return { ...r, weight: num(r.weight) }
  },
  reelIn: () => rpc<ReelInResult>('reel_in'),
  buyBait: (pack: boolean) => rpc<BuyBaitResult>('buy_bait', { p_pack: pack }),
  sellFish: (ids: number[]) => rpc<SellResult>('sell_fish', { p_ids: ids }),
  sellAllFish: () => rpc<SellResult>('sell_all_fish'),
  setFishLocked: (id: number, locked: boolean) => rpc<null>('set_fish_locked', { p_id: id, p_locked: locked }),

  // ---- To-do list (plain rows, protected by row level security) ----
  async getTodos(): Promise<Todo[]> {
    const { data, error } = await supabase.from('todos').select('id, text, done, created_at').order('created_at')
    if (error) throw new Error(error.message)
    return data
  },
  async addTodo(text: string): Promise<Todo> {
    const { data, error } = await supabase.from('todos').insert({ text }).select('id, text, done, created_at').single()
    if (error) throw new Error(/row-level security|list is full/.test(error.message) ? 'Your list is full (100 tasks).' : error.message)
    return data
  },
  async setTodoDone(id: number, done: boolean) {
    const { error } = await supabase.from('todos').update({ done }).eq('id', id)
    if (error) throw new Error(error.message)
  },
  async deleteTodos(ids: number[]) {
    const { error } = await supabase.from('todos').delete().in('id', ids)
    if (error) throw new Error(error.message)
  },
}
