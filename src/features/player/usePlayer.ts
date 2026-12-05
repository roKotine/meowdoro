import { useCallback, useEffect, useState } from 'react'
import { loadJson, saveJson } from '../../lib/localSave'
import type { SessionReward } from '../../core/rewards'

export interface PlayerData {
  coins: number
  totalXp: number
  totalFocusMinutes: number
}

const EMPTY: PlayerData = { coins: 0, totalXp: 0, totalFocusMinutes: 0 }

export function usePlayer() {
  const [player, setPlayer] = useState<PlayerData>(() => loadJson('player', EMPTY))

  useEffect(() => saveJson('player', player), [player])

  const applyReward = useCallback((r: SessionReward) => {
    setPlayer((p) => ({
      coins: p.coins + r.coins,
      totalXp: p.totalXp + r.xp,
      totalFocusMinutes: p.totalFocusMinutes + r.minutes,
    }))
  }, [])

  return { player, applyReward }
}
