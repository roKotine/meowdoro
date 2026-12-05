import { levelFromTotalXp, MAX_LEVEL } from '../core/progression'
import type { PlayerData } from '../features/player/usePlayer'

export function PlayerStats({ player }: { player: PlayerData }) {
  const { level, xpIntoLevel, xpForThisLevel } = levelFromTotalXp(player.totalXp)
  const pct = level >= MAX_LEVEL ? 100 : (xpIntoLevel / xpForThisLevel) * 100
  const hours = (player.totalFocusMinutes / 60).toFixed(1)

  return (
    <div className="flex w-full max-w-sm flex-col gap-2 text-amber-950">
      <div className="flex items-center justify-between font-bold">
        <span>Lv. {level}</span>
        <span>🪙 {player.coins.toLocaleString()}</span>
      </div>
      <div className="h-4 w-full overflow-hidden rounded-full border-2 border-amber-900 bg-amber-100">
        <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <div className="flex justify-between text-xs">
        <span>{level >= MAX_LEVEL ? 'MAX LEVEL' : `${xpIntoLevel} / ${xpForThisLevel} XP`}</span>
        <span>{hours} h studied</span>
      </div>
    </div>
  )
}
