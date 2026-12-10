import { useEffect, useRef } from 'react'
import { formatLbs, SHINY_TEXT, TIER_COLORS, TIER_LABELS, TIER_ORDER } from '../../core/fishing'
import type { FishDef, FishRecord } from '../../lib/api'
import { FishIcon } from './FishIcon'

/** Fish Diary: every fish in the river, how many you've caught, your biggest. */
export function FishDiary({ fish, records, onClose }: { fish: FishDef[]; records: FishRecord[]; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => closeRef.current?.focus(), [])
  const byId = new Map(records.map((r) => [r.fish_id, r]))
  const found = fish.filter((f) => byId.has(f.id)).length
  // Trash is never shiny.
  const canShine = fish.filter((f) => f.tier !== 'trash')
  const shinyFound = canShine.filter((f) => (byId.get(f.id)?.shiny_caught ?? 0) > 0).length
  // Fish by tier (common first), trash last.
  const tiers = [...TIER_ORDER.filter((t) => t !== 'trash'), 'trash' as const]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="diary-title"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="pixel-box flex max-h-[90dvh] w-full max-w-3xl flex-col gap-3 p-4">
        <div className="border-line flex items-center justify-between gap-2 border-b-3 pb-3">
          <h2 id="diary-title" className="font-pixel text-sm">
            FISH DIARY
          </h2>
          <div className="flex flex-wrap justify-end gap-1.5">
            <span className="pixel-inset px-2 py-1 text-[11px] font-bold">
              {found}/{fish.length} FOUND
            </span>
            <span className="pixel-inset px-2 py-1 text-[11px] font-bold" style={{ color: SHINY_TEXT }}>
              ★ {shinyFound}/{canShine.length} SHINY
            </span>
          </div>
        </div>
        <p className="text-muted text-[10px]">FRESHWATER RIVER</p>

        <div className="-mr-2 flex flex-col gap-4 overflow-y-auto pr-2">
          {tiers.map((tier) => {
            const list = fish.filter((f) => f.tier === tier)
            if (list.length === 0) return null
            return (
              <div key={tier}>
                <h3 className="font-pixel mb-2 text-[11px]" style={{ color: TIER_COLORS[tier] }}>
                  {TIER_LABELS[tier]}
                </h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {list.map((f) => {
                    const r = byId.get(f.id)
                    return (
                      <div
                        key={f.id}
                        className="bg-panel-alt flex flex-col items-center gap-1 rounded-[3px] border-3 p-2 text-center"
                        style={{ borderColor: r ? TIER_COLORS[f.tier] : 'var(--line)' }}
                      >
                        <div className="bg-inset rounded-[2px]">
                          <FishIcon fish={f} hidden={!r} shiny={(r?.shiny_caught ?? 0) > 0} size={64} />
                        </div>
                        <div className="w-full truncate text-[10px] font-bold">{r ? f.name.toUpperCase() : '???'}</div>
                        {r ? (
                          <div className="text-muted flex flex-col text-[9px]">
                            <span>CAUGHT x{r.caught}</span>
                            {r.best_weight !== null && <span>BEST {formatLbs(r.best_weight)}</span>}
                            {f.tier !== 'trash' &&
                              (r.shiny_caught > 0 ? (
                                <span className="font-bold" style={{ color: SHINY_TEXT }}>
                                  ★ SHINY CAUGHT x{r.shiny_caught}
                                </span>
                              ) : (
                                <span>☆ SHINY: NOT YET</span>
                              ))}
                          </div>
                        ) : (
                          <div className="text-muted text-[9px]">NOT CAUGHT YET</div>
                        )}
                        {f.min_weight !== null && f.max_weight !== null && (
                          <div className="text-muted text-[8px]">
                            {f.min_weight.toFixed(2)}–{f.max_weight.toFixed(2)} LBS
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>

        <button ref={closeRef} onClick={onClose} className="pixel-btn self-end px-4 py-1.5 text-[11px]">
          CLOSE
        </button>
      </div>
    </div>
  )
}
