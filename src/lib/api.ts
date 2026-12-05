/**
 * Thin typed wrappers around the Supabase database functions defined in
 * supabase/migrations. The server decides all rewards; these only ask.
 */
import { supabase } from './supabase'
import type { SessionReward } from '../core/rewards'

export interface Profile {
  id: string
  username: string
  coins: number
  total_xp: number
  total_focus_minutes: number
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
      .select('id, username, coins, total_xp, total_focus_minutes')
      .eq('id', userId)
      .single()
    if (error) throw new Error(error.message)
    return data
  },

  isUsernameAvailable: (username: string) => rpc<boolean>('is_username_available', { p_username: username }),

  getActiveFocus: () => rpc<ServerSession | null>('get_active_focus'),
  startFocus: (minutes: number) => rpc<ServerSession>('start_focus', { p_planned_minutes: minutes }),
  pauseFocus: () => rpc<ServerSession | null>('pause_focus'),
  resumeFocus: () => rpc<ServerSession | null>('resume_focus'),
  endFocus: () => rpc<SessionReward | null>('end_focus'),
}
