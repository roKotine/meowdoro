import { useState } from 'react'
import { spriteUrl } from '../../components/CatAvatar'
import { CoinIcon } from '../../components/CoinIcon'
import { formatLbs, SHINY_COLOR, SHINY_TEXT, TIER_COLORS, TIER_LABELS, TIER_ORDER, type FishSize } from '../../core/fishing'
import type { CaughtFish } from '../../lib/api'
import { FishIcon } from './FishIcon'
import type { Fishing } from './useFishing'

type Sort = 'new' | 'value' | 'rarity'

/** Right column: every fish caught and not sold yet, with SELL / SELL ALL. */
export function FishBucket({ fishing, coins }: { fishing: Fishing; coins: number | null }) {
  const { bucket, fishById, selling } = fishing
  const [sort, setSort] = useState<Sort>('new')
  const [confirmAll, setConfirmAll] = useState(false)

  const tierRank = (f: CaughtFish) => TIER_ORDER.indexOf(fishById.get(f.fish_id)?.tier ?? 'trash')

  // One row per fish; trash of the same kind stacks into one row (x2, x3...).
  const rows: Row[] = []
  const trashRows = new Map<string, Row>()
  for (const f of bucket) {
    if (fishById.get(f.fish_id)?.tier !== 'trash') {
      rows.push({ f, ids: [f.id] })
      continue
    }
    const stack = trashRows.get(f.fish_id)
    if (stack) {
      stack.ids.push(f.id)
      if (f.id > stack.f.id) stack.f = f // newest catch decides where it sorts
    } else {
      const row = { f, ids: [f.id] }
      trashRows.set(f.fish_id, row)
      rows.push(row)
    }
  }
  const sorted = rows.sort(({ f: a }, { f: b }) => {
    if (sort === 'value') return b.price - a.price || b.id - a.id
    if (sort === 'rarity') return Number(b.shiny) - Number(a.shiny) || tierRank(b) - tierRank(a) || b.price - a.price
    return b.id - a.id
  })
  // SELL ALL keeps shiny and locked fish safe.
  const sellable = bucket.filter((f) => !f.shiny && !f.locked)
  const sellableValue = sellable.reduce((sum, f) => sum + f.price, 0)
  const busy = selling !== null

  return (
    <section className="pixel-box flex flex-col gap-3 p-3" aria-labelledby="bucket-title">
      <div className="border-line flex items-center justify-between gap-2 border-b-3 pb-2">
        <h2 id="bucket-title" className="font-pixel text-xs">
          FISH BUCKET <span className="text-muted">({bucket.length})</span>
        </h2>
        <span className="flex items-center gap-1 text-xs font-bold" title="Your MeowCoins">
          <CoinIcon /> {coins === null ? '...' : coins.toLocaleString()}
        </span>
      </div>

      {/* Sort */}
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Sort fish">
        {(
          [
            ['new', 'NEWEST'],
            ['value', 'VALUE'],
            ['rarity', 'RARITY'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setSort(key)}
            aria-pressed={sort === key}
            className={`pixel-btn py-1 text-[9px] ${sort === key ? 'pixel-btn-accent' : ''}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Sell all (with a confirm step) */}
      {confirmAll ? (
        <div className="pixel-inset flex flex-col gap-2 p-2 text-center text-[10px]">
          <span className="flex items-center justify-center gap-1">
            SELL {sellable.length} FOR <CoinIcon className="size-3" /> <b>{sellableValue}</b>?
          </span>
          {bucket.length > sellable.length && <span className="text-muted">SHINY AND LOCKED FISH ARE KEPT</span>}
          <div className="grid grid-cols-2 gap-2">
            <button
              className="pixel-btn pixel-btn-accent py-1.5 text-[10px]"
              disabled={busy}
              onClick={async () => {
                await fishing.sellAll()
                setConfirmAll(false)
              }}
            >
              {selling === 'all' ? '...' : 'YES, SELL'}
            </button>
            <button className="pixel-btn py-1.5 text-[10px]" disabled={busy} onClick={() => setConfirmAll(false)}>
              CANCEL
            </button>
          </div>
        </div>
      ) : (
        <button
          className="pixel-btn font-pixel flex items-center justify-center gap-1.5 py-2 text-[11px]"
          disabled={busy || sellable.length === 0}
          onClick={() => setConfirmAll(true)}
        >
          SELL ALL <CoinIcon className="size-3" /> {sellableValue}
        </button>
      )}

      {fishing.error && (
        <p className="text-danger text-center text-[10px]" role="alert">
          {fishing.error}
        </p>
      )}

      {/* The list */}
      <ul className="-mr-1 flex max-h-[34rem] flex-col gap-2 overflow-y-auto pr-1">
        {sorted.length === 0 && <li className="text-muted py-6 text-center text-[10px]">YOUR BUCKET IS EMPTY. GO CATCH SOMETHING!</li>}
        {sorted.map(({ f, ids }) => {
          const def = fishById.get(f.fish_id)
          if (!def) return null
          const isTrash = def.tier === 'trash'
          const count = ids.length
          const total = f.price * count
          const color = f.shiny ? SHINY_COLOR : TIER_COLORS[def.tier]
          return (
            <li
              key={f.id}
              className="bg-panel-alt flex items-center gap-2 rounded-[3px] border-3 p-1"
              style={{ borderColor: color }}
            >
              <div className="bg-inset rounded-[2px]">
                <FishIcon fish={def} shiny={f.shiny} size={64} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 text-[11px] font-bold">
                  {f.shiny && <span style={{ color: SHINY_TEXT }}>★</span>}
                  <span className="truncate">{def.name.toUpperCase()}</span>
                  {count > 1 && <span className="bg-screen text-screen-text shrink-0 rounded-[2px] px-1 text-[9px]">x{count}</span>}
                </div>
                <div className="text-[9px] font-bold" style={{ color: f.shiny ? SHINY_TEXT : color }}>
                  {f.shiny ? 'SHINY ' : ''}
                  {TIER_LABELS[def.tier]}
                </div>
                <div className="text-muted mt-0.5 flex flex-wrap items-center gap-1 text-[9px]">
                  {f.weight !== null ? formatLbs(f.weight) : 'NO WEIGHT'}
                  <SizeBadge size={f.size} />
                  {f.perfect && <PerfectBadge />}
                </div>
              </div>
              {/* Trash is worth nothing: no lock */}
              {!isTrash && (
                <LockButton locked={f.locked} name={def.name} onToggle={() => void fishing.setLocked(f.id, !f.locked)} />
              )}
              <button
                className="pixel-btn flex shrink-0 flex-col items-center gap-0.5 px-2 py-1 text-[9px]"
                disabled={busy || (!isTrash && f.locked)}
                title={!isTrash && f.locked ? 'Unlock it to sell' : undefined}
                onClick={() => void (count > 1 ? fishing.sellMany(f.id, ids) : fishing.sellOne(f.id))}
                aria-label={`Sell ${count > 1 ? `${count} ` : ''}${def.name} for ${total} MeowCoins`}
              >
                {selling === `fish:${f.id}` ? (
                  '...'
                ) : (
                  <>
                    <span>{count > 1 ? 'SELL ALL' : 'SELL'}</span>
                    <span className="flex items-center gap-0.5 font-bold">
                      <CoinIcon className="size-3" />
                      {total}
                    </span>
                  </>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** A bucket row: one fish, or a stack of the same trash. */
interface Row {
  f: CaughtFish
  ids: number[]
}

/** Locked = the lock sprite; unlocked = the same lock, greyed out. */
function LockButton({ locked, name, onToggle }: { locked: boolean; name: string; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      aria-pressed={locked}
      aria-label={locked ? `Unlock ${name}` : `Lock ${name}`}
      title={locked ? 'Locked: it will not be sold' : 'Lock it so it is never sold'}
      className="shrink-0 rounded-[2px] p-1 hover:bg-black/10"
    >
      <img
        src={spriteUrl('fishing/Locked.png')}
        alt=""
        draggable={false}
        className="pixelated size-6"
        style={locked ? undefined : { filter: 'grayscale(1)', opacity: 0.35 }}
      />
    </button>
  )
}

export function PerfectBadge() {
  return (
    <span className="rounded-[2px] px-1 text-[9px] font-bold text-white" style={{ background: '#f59e0b', textShadow: '1px 1px 0 #1e1b2e' }}>
      PERFECT
    </span>
  )
}

export function SizeBadge({ size }: { size: FishSize }) {
  if (!size) return null
  return (
    <span
      className="rounded-[2px] px-1 text-[9px] font-bold text-white"
      style={{ background: size === 'huge' ? '#e53935' : '#6b6478', textShadow: '1px 1px 0 #1e1b2e' }}
    >
      {size === 'huge' ? 'HUGE' : 'TINY'}
    </span>
  )
}
