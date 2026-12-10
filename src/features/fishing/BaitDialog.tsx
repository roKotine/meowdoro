import { useEffect, useRef, useState } from 'react'
import { spriteUrl } from '../../components/CatAvatar'
import { CoinIcon } from '../../components/CoinIcon'
import { WormIcon } from '../../components/WormIcon'
import { api, type BuyBaitResult, type FishingSettings } from '../../lib/api'
import { playSound } from '../../lib/sound'

/** BAIT window (from the jar button): worms you have, how to earn them, buy more. */
export function BaitDialog({
  bait,
  coins,
  settings,
  outOfBait,
  onBought,
  onClose,
}: {
  bait: number | null
  coins: number | null
  settings: FishingSettings
  /** Opened from OUT OF BAIT: say so at the top. */
  outOfBait: boolean
  onBought: (r: BuyBaitResult) => void
  onClose: () => void
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => closeRef.current?.focus(), [])
  const [busy, setBusy] = useState<'one' | 'pack' | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function buy(pack: boolean) {
    setBusy(pack ? 'pack' : 'one')
    setError(null)
    try {
      const r = await api.buyBait(pack)
      playSound('click')
      onBought(r)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not buy bait.')
    } finally {
      setBusy(null)
    }
  }

  const options = [
    { key: 'one' as const, pack: false, count: 1, price: settings.bait_price },
    { key: 'pack' as const, pack: true, count: settings.bait_pack_size, price: settings.bait_pack_price },
  ]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bait-title"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="pixel-box flex w-full max-w-xs flex-col gap-3 p-5">
        <div className="border-line flex items-center justify-between border-b-3 pb-3">
          <h2 id="bait-title" className="font-pixel text-sm">
            BAIT
          </h2>
          <button ref={closeRef} onClick={onClose} className="pixel-btn px-3 py-1 text-[11px]" aria-label="Close bait">
            X
          </button>
        </div>

        {outOfBait && (
          <p className="text-danger text-center text-[11px] font-bold" role="alert">
            OUT OF BAIT! FOCUS OR BUY MORE.
          </p>
        )}

        <div className="flex items-center gap-3">
          <div className="cat-stage pixel-inset flex size-20 shrink-0 items-center justify-center">
            <img src={spriteUrl('fishing/bait_jar.png')} alt="" draggable={false} className="pixelated size-16" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-pixel text-xs">WIGGLY WORMS</div>
            <div className={`mt-1 flex items-center gap-1.5 text-lg font-bold ${bait === 0 ? 'text-danger' : ''}`}>
              <WormIcon className="size-6" /> x{bait === null ? '...' : bait.toLocaleString()}
            </div>
          </div>
        </div>

        <ul className="pixel-inset flex list-disc flex-col gap-1 py-2 pr-2 pl-6 text-[10px] leading-snug">
          <li>EVERY CAST USES 1 WORM (EVEN IF IT GETS AWAY).</li>
          <li>REEL TOO EARLY AND YOU GET THE WORM BACK.</li>
          <li>FOCUS TO EARN WORMS: 1 PER MINUTE, x2 IF YOU FINISH 2 SESSIONS, x3 FOR ALL 3.</li>
        </ul>

        <div className="grid grid-cols-2 gap-2">
          {options.map((o) => (
            <button
              key={o.key}
              className="pixel-btn flex flex-col items-center gap-1 py-2 text-[10px]"
              disabled={busy !== null || coins === null || coins < o.price}
              onClick={() => void buy(o.pack)}
              aria-label={`Buy ${o.count} worm${o.count > 1 ? 's' : ''} for ${o.price} MeowCoins`}
            >
              {busy === o.key ? (
                '...'
              ) : (
                <>
                  <span className="flex items-center gap-1 font-bold">
                    BUY {o.count} <WormIcon className="size-4" />
                  </span>
                  <span className="flex items-center gap-1">
                    <CoinIcon className="size-3" /> {o.price}
                  </span>
                </>
              )}
            </button>
          ))}
        </div>
        <p className="text-muted text-center text-[10px]">
          YOU HAVE <CoinIcon className="inline size-3 align-[-2px]" /> {coins === null ? '...' : coins.toLocaleString()}
        </p>
        {error && (
          <p className="text-danger text-center text-[10px]" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
