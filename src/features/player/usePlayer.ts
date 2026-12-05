import { useCallback, useEffect, useState } from 'react'
import { api, type Profile } from '../../lib/api'

/** Loads the player's profile (coins, XP, minutes) from the server. */
export function usePlayer(userId: string) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      setProfile(await api.getProfile(userId))
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your profile.')
    }
  }, [userId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { profile, error, refresh }
}
