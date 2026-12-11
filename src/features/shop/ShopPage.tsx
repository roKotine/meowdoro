import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnalogClock } from '../../components/AnalogClock'
import { CatAvatar, spriteUrl } from '../../components/CatAvatar'
import { XpBar } from '../../components/XpBar'
import { levelFromTotalXp } from '../../core/progression'
import { clockSkin, xpBarSkin } from '../../core/skins'
import { CoinIcon } from '../../components/CoinIcon'
import { ItemIcon } from '../../components/ItemIcon'
import { EFFECT_LABELS, RARITY_COLORS, RARITY_LABELS } from '../../core/cosmetics'
import { api, type CatalogItem, type InventoryEntry, type Profile } from '../../lib/api'
import { SHOP_CATEGORIES } from './breeds'
import type { Catalog } from './useCatalog'

const MAX_PER_PURCHASE = 10

/** Bought once, owned forever. */
const ONE_TIME = new Set(['breed', 'clock', 'xp_bar'])

const CATEGORY_NOTES: Record<string, string> = {
  box: 'BOXES GO TO YOUR INVENTORY - OPEN THEM THERE.',
  breed: 'CAT BREEDS ARE PERMANENT. EQUIP THEM IN YOUR INVENTORY.',
  clock: 'CLOCK SKINS ARE PERMANENT. EQUIP THEM IN YOUR INVENTORY.',
  xp_bar: 'XP BAR SKINS ARE PERMANENT. EQUIP THEM IN YOUR INVENTORY.',
}

interface Props {
  profile: Profile | null
  inventory: InventoryEntry[]
  catalog: Catalog
  /** Reload coins / inventory after a purchase. */
  onChanged: () => Promise<void>
  onGoToInventory: () => void
}

/**
 * The shop, grouped by category. Every purchase is checked and charged by
 * the server (buy_shop_item), never by the browser.
 */
export function ShopPage({ profile, inventory, catalog, onChanged, onGoToInventory }: Props) {
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [message, setMessage] = useState<{ text: string; error: boolean; toInventory?: boolean } | null>(null)
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [oddsOpen, setOddsOpen] = useState<string | null>(null)

  const coins = profile?.coins ?? 0
  const owned = new Set(inventory.map((e) => e.item_id))
  const forSale = catalog.items.filter((i) => i.shop_price !== null)
  const qty = (id: string) => quantities[id] ?? 1
  const level = levelFromTotalXp(profile?.total_xp ?? 0).level

  async function buy(item: CatalogItem, quantity: number) {
    setBusyId(item.id)
    setMessage(null)
    try {
      await api.buyShopItem(item.id, quantity)
      await onChanged()
      setMessage(
        item.category === 'box'
          ? { text: `BOUGHT ${quantity}x ${item.name.toUpperCase()}!`, error: false, toInventory: true }
          : {
              text: `${item.name.toUpperCase()} ${item.category === 'breed' ? 'ADOPTED' : 'BOUGHT'}!`,
              error: false,
              toInventory: true,
            },
      )
      setQuantities((q) => ({ ...q, [item.id]: 1 }))
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : 'Something went wrong.', error: true })
    } finally {
      setBusyId(null)
      setConfirmId(null)
    }
  }

  return (
    <section className="pixel-box flex flex-col gap-5 p-4" aria-labelledby="shop-title">
      <div className="border-line flex flex-wrap items-center justify-between gap-3 border-b-3 pb-3">
        <h2 id="shop-title" className="font-pixel text-sm">
          SHOP
        </h2>
        <div className="pixel-inset flex items-center gap-2 px-3 py-2 text-xs font-bold">
          <CoinIcon />
          {profile ? coins.toLocaleString() : '...'} MEOWCOINS
        </div>
      </div>

      {message && (
        <div
          className={`pixel-inset flex flex-wrap items-center justify-center gap-3 p-2 text-center text-xs ${message.error ? 'text-danger' : ''}`}
          role="status"
        >
          {message.text}
          {message.toInventory && (
            <button onClick={onGoToInventory} className="pixel-btn pixel-btn-accent px-3 py-1 text-[10px]">
              GO TO INVENTORY
            </button>
          )}
        </div>
      )}

      {catalog.error && (
        <p className="text-danger text-xs" role="alert">
          {catalog.error}
        </p>
      )}

      {SHOP_CATEGORIES.map(({ category, label }) => {
        const items = forSale.filter((i) => i.category === category)
        if (items.length === 0) return null

        return (
          <div key={category}>
            <h3 className="font-pixel mb-1 text-xs">{label}</h3>
            <p className="text-muted mb-3 text-[10px]">
              {CATEGORY_NOTES[category] ?? ''}
            </p>
            <div
              className={`grid gap-3 ${category === 'xp_bar' ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'}`}
            >
              {items.map((item) => {
                const price = item.shop_price ?? 0
                const isBox = item.category === 'box'
                const ownedBreed = ONE_TIME.has(item.category) && owned.has(item.id)
                const n = isBox ? qty(item.id) : 1
                const total = price * n
                const canAfford = !!profile && coins >= total
                const busy = busyId === item.id

                return (
                  <div
                    key={item.id}
                    className="bg-panel-alt border-line flex flex-col gap-2 rounded-[3px] border-3 p-2 shadow-[3px_3px_0_var(--line)]"
                  >
                    <div className="cat-stage pixel-inset flex justify-center py-2">
                      {isBox ? (
                        <img src={spriteUrl(item.sprite)} alt="" className="pixelated size-32" />
                      ) : item.category === 'clock' ? (
                        <AnalogClock progress={0.4} skin={clockSkin(item.id)} className="size-32" />
                      ) : item.category === 'xp_bar' ? (
                        <div className="w-full px-2 py-3">
                          <XpBar level={level} progress={0.6} label={item.name} skin={xpBarSkin(item.id)} />
                        </div>
                      ) : (
                        <CatAvatar body={item.sprite} scale={2} />
                      )}
                    </div>
                    <div className="truncate text-center text-xs font-bold">{item.name.toUpperCase()}</div>
                    <div className="flex items-center justify-center gap-1.5 text-[11px]">
                      {ownedBreed ? (
                        'OWNED'
                      ) : (
                        <>
                          <CoinIcon /> {price.toLocaleString()}
                          {isBox && ' EACH'}
                        </>
                      )}
                    </div>

                    {isBox && (
                      <div className="flex items-stretch gap-1.5">
                        <button
                          className="pixel-btn px-2 text-xs"
                          onClick={() => setQuantities((q) => ({ ...q, [item.id]: Math.max(1, n - 1) }))}
                          disabled={n <= 1 || busy}
                          aria-label="One fewer"
                        >
                          -
                        </button>
                        <div className="pixel-inset flex flex-1 items-center justify-center text-xs font-bold" aria-live="polite">
                          {n}
                        </div>
                        <button
                          className="pixel-btn px-2 text-xs"
                          onClick={() => setQuantities((q) => ({ ...q, [item.id]: Math.min(MAX_PER_PURCHASE, n + 1) }))}
                          disabled={n >= MAX_PER_PURCHASE || busy}
                          aria-label="One more"
                        >
                          +
                        </button>
                      </div>
                    )}

                    {ownedBreed ? (
                      <ShopBtn disabled>OWNED</ShopBtn>
                    ) : confirmId === item.id ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <ShopBtn onClick={() => void buy(item, n)} disabled={busyId !== null} accent>
                          {busy ? '...' : 'YES'}
                        </ShopBtn>
                        <ShopBtn onClick={() => setConfirmId(null)} disabled={busy}>
                          NO
                        </ShopBtn>
                      </div>
                    ) : (
                      <ShopBtn onClick={() => setConfirmId(item.id)} disabled={busyId !== null || !canAfford} accent>
                        {profile && !canAfford ? 'NOT ENOUGH' : isBox ? `BUY ${n} · ${total}` : 'BUY'}
                      </ShopBtn>
                    )}
                    {confirmId === item.id && (
                      <p className="text-muted text-center text-[9px]">
                        SPEND {total} MEOWCOINS?
                      </p>
                    )}

                    {isBox && (
                      <button
                        className="text-muted text-[10px] underline"
                        onClick={() => setOddsOpen(item.id)}
                        aria-haspopup="dialog"
                      >
                        ODDS & CONTENTS
                      </button>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Odds & contents window for the chosen box */}
            {items.map((item) =>
              oddsOpen === item.id ? <BoxOdds key={item.id} box={item} catalog={catalog} onClose={() => setOddsOpen(null)} /> : null,
            )}
          </div>
        )
      })}

      {!catalog.error && forSale.length === 0 && <p className="text-muted text-xs">LOADING SHOP...</p>}
    </section>
  )
}

/** Clear probability disclosure: chance per rarity, and a picture of everything inside. */
function BoxOdds({ box, catalog, onClose }: { box: CatalogItem; catalog: Catalog; onClose: () => void }) {
  const { gacha, items } = catalog
  const info = gacha.boxes.find((b) => b.item_id === box.id)
  const contents = items.filter((i) => gacha.drops.some((d) => d.box_id === box.id && d.item_id === i.id))
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => closeRef.current?.focus(), [])
  // Rarest first, so the exciting stuff is at the top.
  const rarities = [...gacha.rarities].reverse()
  // Only the rarities this box can drop (for the duplicates line).
  const boxRarities = gacha.rarities.filter((r) => contents.some((i) => i.rarity === r.id))
  const hasUnusual = !!info && info.unusual_chance > 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="odds-title"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="pixel-box flex max-h-[90dvh] w-full max-w-2xl flex-col gap-3 p-4">
        <div className="border-line flex items-center justify-between gap-2 border-b-3 pb-3">
          <h2 id="odds-title" className="font-pixel flex items-center gap-2 text-sm">
            <img src={spriteUrl(box.sprite)} alt="" className="pixelated size-8" />
            {box.name.toUpperCase()}: ODDS & CONTENTS
          </h2>
          <button ref={closeRef} onClick={onClose} className="pixel-btn px-3 py-1 text-[11px]" aria-label="Close odds">
            X
          </button>
        </div>

        <div className="-mr-2 flex flex-col gap-4 overflow-y-auto pr-2 text-[10px]">
          {rarities.map((r) => {
            const odd = gacha.odds.find((o) => o.box_id === box.id && o.rarity === r.id)
            const inRarity = contents.filter((i) => i.rarity === r.id)
            if (!odd || inRarity.length === 0) return null
            const each = +(odd.chance / inRarity.length).toFixed(2)
            return (
              <section key={r.id} aria-label={`${RARITY_LABELS[r.id]} ${odd.chance}%`}>
                <div
                  className="border-line mb-2 flex items-baseline justify-between gap-2 border-b-2 pb-1"
                  style={{ color: RARITY_COLORS[r.id] }}
                >
                  <span className="font-pixel text-xs">{RARITY_LABELS[r.id]}</span>
                  <span className="font-bold">
                    {odd.chance}% <span className="text-muted font-normal">({each}% EACH)</span>
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {inRarity.map((i) => (
                    <div
                      key={i.id}
                      className="bg-panel-alt flex flex-col items-center gap-1 rounded-[3px] border-3 p-1.5 text-center"
                      style={{ borderColor: RARITY_COLORS[r.id] }}
                    >
                      <div className="bg-inset rounded-[2px]">
                        <ItemIcon item={i} size={64} />
                      </div>
                      <span className="text-[9px] leading-tight font-bold">{i.name.toUpperCase()}</span>
                    </div>
                  ))}
                </div>
              </section>
            )
          })}

          {hasUnusual && info && (
            <div style={{ color: RARITY_COLORS.unusual }} className="font-bold">
              ★ ANY ITEM: {+(info.unusual_chance * 100).toFixed(3)}% CHANCE TO BE UNUSUAL (
              {Object.values(EFFECT_LABELS).join(' OR ')})
            </div>
          )}
          <div className="text-muted">
            DUPLICATES BECOME MEOWCOINS:{' '}
            {boxRarities.map((r) => `${RARITY_LABELS[r.id]} ${r.duplicate_coins}`).join(' · ')}.{hasUnusual && ' UNUSUALS ALWAYS STACK.'}
          </div>
        </div>
      </div>
    </div>
  )
}

function ShopBtn({
  children,
  onClick,
  disabled,
  accent = false,
}: {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  accent?: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`pixel-btn w-full py-1.5 text-[10px] ${accent ? 'pixel-btn-accent' : ''}`}
    >
      {children}
    </button>
  )
}
