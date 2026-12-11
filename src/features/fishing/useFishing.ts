import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, type CaughtFish, type FishDef, type FishingData, type FishRecord, type SellResult } from '../../lib/api'
import { playSound } from '../../lib/sound'
import { useGains } from '../../lib/useGains'

/** Fishing catalog + the player's bucket and diary, with selling. */
export function useFishing(onPlayerChanged: () => Promise<void>) {
  const [data, setData] = useState<FishingData | null>(null)
  const [bucket, setBucket] = useState<CaughtFish[]>([])
  const [records, setRecords] = useState<FishRecord[]>([])
  const [error, setError] = useState<string | null>(null)
  const [selling, setSelling] = useState<string | null>(null)
  const { gains, showGain } = useGains()

  const refresh = useCallback(async () => {
    try {
      const [b, r] = await Promise.all([api.getCaughtFish(), api.getFishRecords()])
      setBucket(b)
      setRecords(r)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your fish.')
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    api
      .getFishingData()
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : 'Could not load fishing.'))
    void refresh()
    return () => {
      cancelled = true
    }
  }, [refresh])

  const fishById = useMemo(() => new Map<string, FishDef>((data?.fish ?? []).map((f) => [f.id, f])), [data])

  /** key: what's being sold, so only that button shows "...". */
  async function sell(key: string, fn: () => Promise<SellResult>) {
    setSelling(key)
    setError(null)
    try {
      const r = await fn()
      playSound('fish-sold')
      showGain('coins', r.coins_earned)
      await Promise.all([refresh(), onPlayerChanged()])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not sell.')
    } finally {
      setSelling(null)
    }
  }

  /** Lock/unlock right away (one fish, or a whole trash stack); put it back if the server says no. */
  async function setLocked(ids: number[], locked: boolean) {
    setError(null)
    const set = (value: boolean) => setBucket((b) => b.map((f) => (ids.includes(f.id) ? { ...f, locked: value } : f)))
    set(locked)
    try {
      await Promise.all(ids.map((id) => api.setFishLocked(id, locked)))
    } catch (e) {
      set(!locked)
      setError(e instanceof Error ? e.message : 'Could not lock that fish.')
    }
  }

  return {
    data,
    fishById,
    bucket,
    records,
    error,
    setError,
    selling,
    gains,
    showGain,
    refresh,
    sellOne: (id: number) => sell(`fish:${id}`, () => api.sellFish([id])),
    /** Sell a stack (trash of one kind). key = the row's button. */
    sellMany: (key: number, ids: number[]) => sell(`fish:${key}`, () => api.sellFish(ids)),
    sellAll: () => sell('all', () => api.sellAllFish()),
    setLocked,
  }
}

export type Fishing = ReturnType<typeof useFishing>
