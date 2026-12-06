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

export type ItemCategory = 'breed' | 'hat' | 'face' | 'shirt' | 'wings' | 'background' | 'title'

/** An entry in the item catalog (public, read-only). */
export interface CatalogItem {
  id: string
  category: ItemCategory
  name: string
  rarity: string | null
  /** Path under public/sprites/. */
  sprite: string
  /** Price in the shop, or null if not sold there. */
  shop_price: number | null
  sort_order: number
}

export interface InventoryEntry {
  item_id: string
  quantity: number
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
    const { data, error } = await supabase.from('inventory').select('item_id, quantity')
    if (error) throw new Error(error.message)
    return data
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

  buyShopItem: (itemId: string) => rpc<{ item_id: string; coins: number }>('buy_shop_item', { p_item_id: itemId }),
  /** Pass null to switch back to the base cat. */
  equipBreed: (itemId: string | null) => rpc<{ equipped_breed: string | null }>('equip_breed', { p_item_id: itemId }),
}
