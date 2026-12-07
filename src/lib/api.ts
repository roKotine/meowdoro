/**
 * Thin typed wrappers around the Supabase database functions defined in
 * supabase/migrations. The server decides all rewards and purchases;
 * these only ask.
 */
import { supabase } from './supabase'
import type { SessionReward } from '../core/rewards'

export interface Profile {
  id: string
  username: string
  coins: number
  total_xp: number
  total_focus_minutes: number
  /** Equipped breed item id, or null for the default base cat. */
  equipped_breed: string | null
}

export type CosmeticSlot = 'hat' | 'eyes' | 'face' | 'neck' | 'body' | 'wings'
/** Skins for the timer clock and the XP bar (bought once, one of each worn). */
export type SkinSlot = 'clock' | 'xp_bar'
export type EquipSlot = CosmeticSlot | SkinSlot
export type ItemCategory = 'breed' | 'box' | CosmeticSlot | SkinSlot | 'background' | 'title'
export type Rarity = 'common' | 'rare' | 'ultra' | 'epic' | 'legendary'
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

/** A focus session as reported by the server (times in epoch ms). */
export interface ServerSession {
  id: number
  planned_minutes: number
  started_at_ms: number
  paused_at_ms: number | null
  paused_ms: number
  server_now_ms: number
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(error.message)
  return data as T
}

export const api = {
  async getProfile(userId: string): Promise<Profile> {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, coins, total_xp, total_focus_minutes, equipped_breed')
      .eq('id', userId)
      .single()
    if (error) throw new Error(error.message)
    return data
  },

  async getInventory(): Promise<InventoryEntry[]> {
    // Row level security already limits this to the logged-in player.
    const { data, error } = await supabase.from('inventory').select('item_id, quantity, effect')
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

  getActiveFocus: () => rpc<ServerSession | null>('get_active_focus'),
  startFocus: (minutes: number) => rpc<ServerSession>('start_focus', { p_planned_minutes: minutes }),
  pauseFocus: () => rpc<ServerSession | null>('pause_focus'),
  resumeFocus: () => rpc<ServerSession | null>('resume_focus'),
  endFocus: () => rpc<SessionReward | null>('end_focus'),

  buyShopItem: (itemId: string, quantity = 1) =>
    rpc<{ item_id: string; quantity: number; coins: number }>('buy_shop_item', { p_item_id: itemId, p_quantity: quantity }),
  openBox: (boxId: string) => rpc<OpenResult>('open_box', { p_box_id: boxId }),
  /** itemId null = take off whatever is in that slot. */
  equipCosmetic: (slot: EquipSlot, itemId: string | null, effect: UnusualEffect | '' = '') =>
    rpc<unknown>('equip_cosmetic', { p_slot: slot, p_item_id: itemId, p_effect: effect }),
  /** Pass null to switch back to the base cat. */
  equipBreed: (itemId: string | null) => rpc<{ equipped_breed: string | null }>('equip_breed', { p_item_id: itemId }),
}
