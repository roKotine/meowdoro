import { useCallback, useEffect, useState } from 'react'
import { api, type InventoryEntry, type Profile } from '../../lib/api'

/** Loads the player's profile (coins, XP, breed) and inventory from the server. */
export function usePlayer(userId: string) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [inventory, setInventory] = useState<InventoryEntry[]>([])
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const [p, inv] = await Promise.all([api.getProfile(userId), api.getInventory()])
      setProfile(p)
      setInventory(inv)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your profile.')
    }
  }, [userId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { profile, inventory, error, refresh }
}
