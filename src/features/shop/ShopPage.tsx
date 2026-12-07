import { useState, type ReactNode } from 'react'
import { AnalogClock } from '../../components/AnalogClock'
import { CatAvatar, spriteUrl } from '../../components/CatAvatar'
import { XpBar } from '../../components/XpBar'
import { levelFromTotalXp } from '../../core/progression'
import { clockSkin, xpBarSkin } from '../../core/skins'
import { CoinIcon } from '../../components/CoinIcon'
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
                          −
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
                        onClick={() => setOddsOpen(oddsOpen === item.id ? null : item.id)}
                        aria-expanded={oddsOpen === item.id}
                      >
                        {oddsOpen === item.id ? 'HIDE ODDS' : 'ODDS & CONTENTS'}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Odds disclosure for the opened box */}
            {items.map((item) =>
              oddsOpen === item.id ? <BoxOdds key={item.id} box={item} catalog={catalog} /> : null,
            )}
          </div>
        )
      })}

      {!catalog.error && forSale.length === 0 && <p className="text-muted text-xs">LOADING SHOP...</p>}
    </section>
  )
}

/** Clear probability disclosure: chance per rarity + what's inside. */
function BoxOdds({ box, catalog }: { box: CatalogItem; catalog: Catalog }) {
  const { gacha, items } = catalog
  const info = gacha.boxes.find((b) => b.item_id === box.id)
  const contents = items.filter((i) => gacha.drops.some((d) => d.box_id === box.id && d.item_id === i.id))

  return (
    <div className="pixel-inset mt-3 flex flex-col gap-3 p-3 text-[10px]">
      <div className="font-pixel text-[10px]">{box.name.toUpperCase()} - ODDS</div>
      {gacha.rarities.map((r) => {
        const odd = gacha.odds.find((o) => o.box_id === box.id && o.rarity === r.id)
        const inRarity = contents.filter((i) => i.rarity === r.id)
        if (!odd || inRarity.length === 0) return null
        return (
          <div key={r.id}>
            <div className="flex justify-between font-bold" style={{ color: RARITY_COLORS[r.id] }}>
              <span>{RARITY_LABELS[r.id]}</span>
              <span>{odd.chance}%</span>
            </div>
            <div className="text-muted mt-0.5">{inRarity.map((i) => i.name.toUpperCase()).join(' · ')}</div>
          </div>
        )
      })}
      {info && (
        <div style={{ color: RARITY_COLORS.unusual }} className="font-bold">
          ★ ANY ITEM: {+(info.unusual_chance * 100).toFixed(3)}% CHANCE TO BE UNUSUAL (
          {Object.values(EFFECT_LABELS).join(' OR ')})
        </div>
      )}
      <div className="text-muted">
        DUPLICATES BECOME MEOWCOINS:{' '}
        {gacha.rarities.map((r) => `${RARITY_LABELS[r.id]} ${r.duplicate_coins}`).join(' · ')}. UNUSUALS ALWAYS STACK.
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
