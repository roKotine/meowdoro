import { useState, type ReactNode } from 'react'
import { CatAvatar } from '../../components/CatAvatar'
import { CoinIcon } from '../../components/CoinIcon'
import { api, type CatalogItem, type InventoryEntry, type Profile } from '../../lib/api'
import { BASE_CAT, SHOP_CATEGORIES } from './breeds'

interface Props {
  profile: Profile | null
  inventory: InventoryEntry[]
  catalog: CatalogItem[]
  catalogError: string | null
  /** Reload coins / inventory / equipped breed after a change. */
  onChanged: () => Promise<void>
}

/**
 * The shop. Items are grouped by category; a category only appears once it
 * has something for sale (right now: cat breeds). Every purchase is checked
 * and charged by the server (buy_shop_item), never by the browser.
 */
export function ShopPage({ profile, inventory, catalog, catalogError, onChanged }: Props) {
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)

  const coins = profile?.coins ?? 0
  const owned = new Set(inventory.map((e) => e.item_id))
  const forSale = catalog.filter((i) => i.shop_price !== null)

  async function act(id: string, fn: () => Promise<string>) {
    setBusyId(id)
    setMessage(null)
    try {
      const text = await fn()
      await onChanged()
      setMessage({ text, error: false })
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : 'Something went wrong.', error: true })
    } finally {
      setBusyId(null)
      setConfirmId(null)
    }
  }

  const buy = (item: CatalogItem) =>
    act(item.id, async () => {
      await api.buyShopItem(item.id)
      return `${item.name.toUpperCase()} ADOPTED! PRESS EQUIP TO WEAR IT.`
    })

  const equip = (id: string | null, name: string) =>
    act(id ?? 'base', async () => {
      await api.equipBreed(id)
      return `NOW WEARING ${name.toUpperCase()}.`
    })

  return (
    <section className="pixel-box flex flex-col gap-5 p-4" aria-labelledby="shop-title">
      <div className="border-line flex flex-wrap items-center justify-between gap-3 border-b-3 pb-3">
        <div>
          <h2 id="shop-title" className="font-pixel text-sm">
            SHOP
          </h2>
          <p className="text-muted mt-2 text-[11px]">CAT BREEDS ARE PERMANENT ONCE ADOPTED.</p>
        </div>
        <div className="pixel-inset flex items-center gap-2 px-3 py-2 text-xs font-bold">
          <CoinIcon />
          {profile ? coins.toLocaleString() : '...'} MEOWCOINS
        </div>
      </div>

      {message && (
        <p className={`pixel-inset p-2 text-center text-xs ${message.error ? 'text-danger' : ''}`} role="status">
          {message.text}
        </p>
      )}

      {catalogError && (
        <p className="text-danger text-xs" role="alert">
          {catalogError}
        </p>
      )}

      {SHOP_CATEGORIES.map(({ category, label }) => {
        const items = forSale.filter((i) => i.category === category)
        if (items.length === 0) return null
        const isBreeds = category === 'breed'

        return (
          <div key={category}>
            <h3 className="font-pixel mb-3 text-xs">{label}</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {/* Everyone owns the base cat, so they can always switch back. */}
              {isBreeds && (
                <ShopCard name={BASE_CAT.name} sprite={BASE_CAT.sprite} priceLabel="DEFAULT">
                  {profile?.equipped_breed === null ? (
                    <CardButton disabled>EQUIPPED</CardButton>
                  ) : (
                    <CardButton onClick={() => equip(null, BASE_CAT.name)} disabled={busyId !== null}>
                      EQUIP
                    </CardButton>
                  )}
                </ShopCard>
              )}

              {items.map((item) => {
                const price = item.shop_price ?? 0
                const isOwned = owned.has(item.id)
                const isEquipped = profile?.equipped_breed === item.id
                const busy = busyId === item.id

                return (
                  <ShopCard
                    key={item.id}
                    name={item.name}
                    sprite={item.sprite}
                    priceLabel={isOwned && isBreeds ? 'OWNED' : price.toLocaleString()}
                    showCoin={!(isOwned && isBreeds)}
                  >
                    {isOwned && isBreeds ? (
                      isEquipped ? (
                        <CardButton disabled>EQUIPPED</CardButton>
                      ) : (
                        <CardButton onClick={() => equip(item.id, item.name)} disabled={busyId !== null}>
                          {busy ? '...' : 'EQUIP'}
                        </CardButton>
                      )
                    ) : confirmId === item.id ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <CardButton onClick={() => buy(item)} disabled={busyId !== null} accent>
                          {busy ? '...' : 'YES'}
                        </CardButton>
                        <CardButton onClick={() => setConfirmId(null)} disabled={busy}>
                          NO
                        </CardButton>
                      </div>
                    ) : (
                      <CardButton
                        onClick={() => setConfirmId(item.id)}
                        disabled={busyId !== null || !profile || coins < price}
                        accent
                      >
                        {profile && coins < price ? 'NOT ENOUGH' : 'BUY'}
                      </CardButton>
                    )}
                  </ShopCard>
                )
              })}
            </div>
          </div>
        )
      })}

      {!catalogError && forSale.length === 0 && <p className="text-muted text-xs">LOADING SHOP...</p>}
    </section>
  )
}

function ShopCard({
  name,
  sprite,
  priceLabel,
  showCoin = false,
  children,
}: {
  name: string
  sprite: string
  priceLabel: string
  showCoin?: boolean
  children: ReactNode
}) {
  return (
    <div className="bg-panel-alt border-line flex flex-col gap-2 rounded-[3px] border-3 p-2 shadow-[3px_3px_0_var(--line)]">
      <div className="cat-stage pixel-inset flex justify-center py-2">
        <CatAvatar body={sprite} scale={2} />
      </div>
      <div className="truncate text-center text-xs font-bold">{name.toUpperCase()}</div>
      <div className="flex items-center justify-center gap-1.5 text-[11px]">
        {showCoin && <CoinIcon />}
        {priceLabel}
      </div>
      {children}
    </div>
  )
}

function CardButton({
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
