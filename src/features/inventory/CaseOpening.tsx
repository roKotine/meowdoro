import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { spriteUrl } from '../../components/CatAvatar'
import { CoinIcon } from '../../components/CoinIcon'
import { ItemIcon } from '../../components/ItemIcon'
import { borderColor, buildReel, EFFECT_LABELS, RARITY_COLORS, RARITY_LABELS, type ReelCard } from '../../core/cosmetics'
import { api, type CatalogItem, type OpenResult } from '../../lib/api'
import { playSound } from '../../lib/sound'
import type { Catalog } from '../shop/useCatalog'

const CARD_W = 112
const GAP = 8
const STEP = CARD_W + GAP
const REEL_LENGTH = 60
const WIN_INDEX = 50

const SPIN_MS = 5500

interface Props {
  box: CatalogItem
  catalog: Catalog
  /** How many of this box the player has before opening. */
  owned: number
  onChanged: () => Promise<void>
  onClose: () => void
}

type Phase = 'loading' | 'spinning' | 'revealed' | 'error'

/**
 * CS:GO-style case opening. The SERVER decides the item first (open_box);
 * the reel is then built around that result and spun to land on it.
 */
export function CaseOpening({ box, catalog, owned, onChanged, onClose }: Props) {
  const [phase, setPhase] = useState<Phase>('loading')
  const [result, setResult] = useState<OpenResult | null>(null)
  const [reel, setReel] = useState<ReelCard[]>([])
  const [offset, setOffset] = useState(0)
  const [animate, setAnimate] = useState(false)
  const [duration, setDuration] = useState(5500)
  const [error, setError] = useState<string | null>(null)
  const [left, setLeft] = useState(owned)

  const viewportRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<number | undefined>(undefined)
  const targetRef = useRef(0)
  const startedRef = useRef(false)
  const doneButtonRef = useRef<HTMLButtonElement>(null)
  const stripRef = useRef<HTMLDivElement>(null)

  const boxInfo = catalog.gacha.boxes.find((b) => b.item_id === box.id)
  const pool = catalog.items.filter((i) =>
    catalog.gacha.drops.some((d) => d.box_id === box.id && d.item_id === i.id),
  )
  const odds = catalog.gacha.odds.filter((o) => o.box_id === box.id)
  const wonItem = result ? catalog.items.find((i) => i.id === result.item_id) : undefined

  const reveal = useCallback(() => {
    window.clearTimeout(timerRef.current)
    setPhase('revealed')
    playSound('box-open')
    void onChanged() // update coins + inventory only once the reel has stopped
  }, [onChanged])

  const open = useCallback(async () => {
    setPhase('loading')
    setError(null)
    setAnimate(false)
    setOffset(0)
    try {
      const res = await api.openBox(box.id)
      const item = catalog.items.find((i) => i.id === res.item_id)
      if (!item) throw new Error('Opened an unknown item - please refresh the page.')
      setResult(res)
      setLeft(res.boxes_left)
      setReel(
        buildReel({ winner: { item, effect: res.effect }, pool, odds, length: REEL_LENGTH, winIndex: WIN_INDEX }),
      )
      const viewport = viewportRef.current?.clientWidth ?? 600
      const jitter = (Math.random() - 0.5) * CARD_W * 0.7
      targetRef.current = WIN_INDEX * STEP + CARD_W / 2 - viewport / 2 + jitter
      const ms = SPIN_MS
      setDuration(ms)
      setPhase('spinning')
      // Two frames: first paint the reel at 0, then start the slide.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          setAnimate(true)
          setOffset(targetRef.current)
        }),
      )
      timerRef.current = window.setTimeout(reveal, ms + 150)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open the box.')
      setPhase('error')
    }
    // pool/odds are derived from props each render; box.id is the real input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box.id, catalog.items, reveal])

  // Open once when the dialog appears (guarded for React StrictMode).
  useLayoutEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    void open()
  }, [open])

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  // Tick each time a new card crosses the centre marker while spinning.
  useEffect(() => {
    if (phase !== 'spinning') return
    let frame = 0
    let lastCard = -1
    const loop = () => {
      const strip = stripRef.current
      const viewport = viewportRef.current
      if (strip && viewport) {
        const x = new DOMMatrixReadOnly(getComputedStyle(strip).transform).m41
        const card = Math.floor((-x + viewport.clientWidth / 2) / STEP)
        if (lastCard !== -1 && card !== lastCard) playSound('reel-tick')
        lastCard = card
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [phase])

  // Stop the page behind the dialog from scrolling.
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  useEffect(() => {
    if (phase === 'revealed') doneButtonRef.current?.focus()
  }, [phase])

  // Esc closes, but not mid-spin.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase !== 'spinning' && phase !== 'loading') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, onClose])

  function skip() {
    setAnimate(false)
    setOffset(targetRef.current)
    reveal()
  }

  const spinning = phase === 'spinning' || phase === 'loading'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
      role="dialog"
      aria-modal="true"
      aria-label={`Opening ${box.name}`}
    >
      <div className="pixel-box flex max-h-[95dvh] w-full max-w-3xl flex-col gap-4 overflow-y-auto p-4">
        <div className="border-line flex items-center gap-3 border-b-3 pb-3">
          <img
            src={spriteUrl(phase === 'revealed' && boxInfo ? boxInfo.open_sprite : box.sprite)}
            alt=""
            className={`pixelated size-16 ${spinning ? 'box-shake' : ''}`}
          />
          <div>
            <h2 className="font-pixel text-xs sm:text-sm">{box.name.toUpperCase()}</h2>
            <p className="text-muted mt-1 text-[10px]">{left} LEFT IN YOUR INVENTORY</p>
          </div>
        </div>

        {/* The reel */}
        <div ref={viewportRef} className="bg-screen border-line relative overflow-hidden rounded-[3px] border-3 py-3">
          <div
            ref={stripRef}
            className="flex"
            style={{
              gap: GAP,
              transform: `translateX(${-offset}px)`,
              transition: animate ? `transform ${duration}ms cubic-bezier(0.1, 0.75, 0.15, 1)` : 'none',
            }}
          >
            {reel.map((card, i) => (
              <div
                key={i}
                className="bg-inset flex shrink-0 flex-col items-center gap-1 rounded-[3px] border-3 border-b-[6px] p-1"
                style={{ width: CARD_W, borderColor: borderColor(card.item.rarity, card.effect) }}
              >
                <ItemIcon item={card.item} effect={i === WIN_INDEX ? card.effect : null} size={80} />
                <div className="w-full truncate text-center text-[9px] font-bold">{card.item.name.toUpperCase()}</div>
              </div>
            ))}
            {reel.length === 0 && <div className="h-[118px]" />}
          </div>
          {/* Centre marker */}
          <div className="pointer-events-none absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 bg-[#f5b700] shadow-[0_0_10px_#f5b700]" />
          <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 border-x-8 border-t-[10px] border-x-transparent border-t-[#e53935]" />
          <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 border-x-8 border-b-[10px] border-x-transparent border-b-[#e53935]" />
        </div>

        {phase === 'error' && (
          <p className="text-danger text-center text-xs" role="alert">
            {error}
          </p>
        )}

        {phase === 'revealed' && result && wonItem && (
          <div className="reveal-pop flex flex-col items-center gap-2 text-center" role="status">
            <div
              className="bg-inset rounded-[3px] border-4 p-2"
              style={{ borderColor: borderColor(result.rarity, result.effect) }}
            >
              <ItemIcon item={wonItem} effect={result.effect} size={160} />
            </div>
            {result.effect && (
              <div className="font-pixel text-xs" style={{ color: RARITY_COLORS.unusual }}>
                ★ UNUSUAL: {EFFECT_LABELS[result.effect]} ★
              </div>
            )}
            <div className="font-pixel text-sm">{wonItem.name.toUpperCase()}</div>
            <div className="text-xs font-bold" style={{ color: RARITY_COLORS[result.rarity] }}>
              {RARITY_LABELS[result.rarity]}
            </div>
            <p className="pixel-inset flex items-center gap-2 px-3 py-2 text-xs">
              {result.duplicate ? (
                <>
                  DUPLICATE - CONVERTED TO <CoinIcon /> +{result.duplicate_coins} MEOWCOINS
                </>
              ) : result.effect ? (
                'ADDED TO YOUR INVENTORY. WEAR IT TO SHOW OFF THE EFFECT!'
              ) : wonItem.category === 'background' ? (
                'NEW! EQUIP IT WITH THE PAINTBRUSH NEXT TO YOUR CAT.'
              ) : (
                'NEW! ADDED TO YOUR INVENTORY.'
              )}
            </p>
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-2">
          {phase === 'spinning' && (
            <button onClick={skip} className="pixel-btn px-4 py-2 text-xs">
              SKIP
            </button>
          )}
          {phase === 'revealed' && left > 0 && (
            <button onClick={() => void open()} className="pixel-btn pixel-btn-accent px-4 py-2 text-xs">
              OPEN ANOTHER ({left} LEFT)
            </button>
          )}
          {(phase === 'revealed' || phase === 'error') && (
            <button ref={doneButtonRef} onClick={onClose} className="pixel-btn px-4 py-2 text-xs">
              DONE
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
