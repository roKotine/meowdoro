import { useEffect, useRef } from 'react'
import { CoinIcon } from '../../components/CoinIcon'
import { formatLbs, SHINY_COLOR, SHINY_TEXT, TIER_COLORS, TIER_LABELS } from '../../core/fishing'
import type { FishDef, LandResult } from '../../lib/api'
import { FishIcon } from './FishIcon'
import { SizeBadge } from './FishBucket'

/** "You caught...!" card shown after winning the reel fight. */
export function CatchDialog({
  result,
  fish,
  selling,
  onKeep,
  onSell,
}: {
  result: LandResult
  fish: FishDef
  selling: boolean
  onKeep: () => void
  onSell: () => void
}) {
  const keepRef = useRef<HTMLButtonElement>(null)
  useEffect(() => keepRef.current?.focus(), [])
  const trash = fish.tier === 'trash'
  const color = result.shiny ? SHINY_COLOR : TIER_COLORS[fish.tier]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="catch-title"
      onKeyDown={(e) => e.key === 'Escape' && onKeep()}
    >
      <div className="pixel-box reveal-pop flex w-full max-w-xs flex-col items-center gap-3 p-5" style={{ borderColor: color }}>
        <p className="font-pixel text-muted text-[11px]">{trash ? 'YOU FISHED UP...' : 'YOU CAUGHT A...'}</p>

        <div className="cat-stage pixel-inset flex w-full justify-center py-3">
          <FishIcon fish={fish} shiny={result.shiny} size={160} />
        </div>

        <h2 id="catch-title" className="font-pixel text-center text-base" style={{ color: result.shiny ? SHINY_TEXT : color }}>
          {result.shiny && '★ SHINY '}
          {fish.name.toUpperCase()}
        </h2>

        <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-bold">
          <span style={{ color: TIER_COLORS[fish.tier] }}>{TIER_LABELS[fish.tier]}</span>
          {result.weight !== null && <span>· {formatLbs(result.weight)}</span>}
          <SizeBadge size={result.size} />
          {result.new_fish && <Badge bg="var(--accent)">NEW!</Badge>}
          {result.new_record && <Badge bg="#3b82f6">NEW RECORD!</Badge>}
          {result.perfect && <Badge bg="#f59e0b">PERFECT CATCH!</Badge>}
        </div>

        <div className="pixel-inset flex w-full items-center justify-between px-3 py-2 text-xs">
          <span className="flex items-center gap-1.5">
            WORTH <CoinIcon /> <b>{result.price}</b>
          </span>
          <span className="text-muted">+{result.xp} XP</span>
        </div>
        {result.perfect && !trash && (
          <p className="-mt-1 text-center text-[10px] font-bold" style={{ color: '#b45309' }}>
            NEVER LEFT THE ZONE: x2 XP, +50% COINS
          </p>
        )}

        <div className="grid w-full grid-cols-2 gap-2">
          <button ref={keepRef} onClick={onKeep} disabled={selling} className="pixel-btn pixel-btn-accent font-pixel py-2.5 text-[11px]">
            KEEP
          </button>
          <button onClick={onSell} disabled={selling} className="pixel-btn font-pixel flex items-center justify-center gap-1.5 py-2.5 text-[11px]">
            {selling ? (
              '...'
            ) : (
              <>
                SELL <CoinIcon className="size-3" /> {result.price}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

function Badge({ bg, children }: { bg: string; children: string }) {
  return (
    <span className="rounded-[2px] px-1 text-white" style={{ background: bg, textShadow: '1px 1px 0 #1e1b2e' }}>
      {children}
    </span>
  )
}
