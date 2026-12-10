import { useCallback, useEffect, useState } from 'react'
import { api, type EquippedEntry, type InventoryEntry, type Profile } from '../../lib/api'

/** Loads the player's profile, inventory and equipped cosmetics from the server. */
export function usePlayer(userId: string) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [inventory, setInventory] = useState<InventoryEntry[]>([])
  const [equipped, setEquipped] = useState<EquippedEntry[]>([])
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const [p, inv, eq] = await Promise.all([api.getProfile(userId), api.getInventory(), api.getEquipped()])
      setProfile(p)
      setInventory(inv)
      setEquipped(eq)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your profile.')
    }
  }, [userId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  /** Update a few profile fields straight from a server reply (no reload). */
  const patchProfile = useCallback((fields: Partial<Profile>) => setProfile((p) => (p ? { ...p, ...fields } : p)), [])

  return { profile, inventory, equipped, error, refresh, patchProfile }
}
