import { useState, type ReactNode } from 'react'
import { AnalogClock } from '../../components/AnalogClock'
import { CatAvatar, spriteUrl } from '../../components/CatAvatar'
import { CatStage } from '../../components/CatStage'
import { XpBar } from '../../components/XpBar'
import { levelFromTotalXp } from '../../core/progression'
import { BASE_CLOCK, BASE_XP_BAR, clockSkin, xpBarSkin } from '../../core/skins'
import { ItemIcon } from '../../components/ItemIcon'
import { borderColor, buildLook, COSMETIC_SLOTS, EFFECT_LABELS, RARITY_COLORS, RARITY_LABELS } from '../../core/cosmetics'
import { loadJson, saveJson } from '../../lib/localSave'
import {
  api,
  type CatalogItem,
  type CosmeticSlot,
  type EquippedEntry,
  type SkinSlot,
  type InventoryEntry,
  type Profile,
} from '../../lib/api'
import { BASE_CAT, breedSprite } from '../shop/breeds'
import type { Catalog } from '../shop/useCatalog'
import { BackgroundPicker } from './BackgroundPicker'
import { CaseOpening } from './CaseOpening'

interface Props {
  profile: Profile | null
  inventory: InventoryEntry[]
  equipped: EquippedEntry[]
  catalog: Catalog
  onChanged: () => Promise<void>
}

/** Inventory tab: open boxes, pick a breed, and wear one cosmetic per type. */
export function InventoryPage({ profile, inventory, equipped, catalog, onChanged }: Props) {
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [openingBox, setOpeningBox] = useState<{ box: CatalogItem; owned: number } | null>(null)
  const [pickingBg, setPickingBg] = useState(false)
  const [sort, setSortState] = useState<CosmeticSort>(() => (loadJson('cosmeticSort', { v: 'rarity' }).v === 'new' ? 'new' : 'rarity'))
  const setSort = (v: CosmeticSort) => {
    setSortState(v)
    saveJson('cosmeticSort', { v })
  }

  const find = (id: string) => catalog.items.find((i) => i.id === id)
  const owned = inventory
    .map((entry) => ({ entry, item: find(entry.item_id) }))
    .filter((x): x is { entry: InventoryEntry; item: CatalogItem } => !!x.item)
  const look = buildLook(equipped, catalog.items)
  const wornBg = equipped.find((e) => e.slot === 'background')?.item_id ?? null
  const newBackgrounds = owned.filter((x) => x.item.category === 'background' && !x.entry.equipped_once).length

  async function act(key: string, fn: () => Promise<unknown>) {
    setBusyKey(key)
    setError(null)
    try {
      await fn()
      await onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    } finally {
      setBusyKey(null)
    }
  }

  const boxes = owned.filter((x) => x.item.category === 'box')
  const breeds = owned.filter((x) => x.item.category === 'breed')
  const level = levelFromTotalXp(profile?.total_xp ?? 0).level

  /** Clock / XP bar group: the base skin is always owned. */
  function skinGroup(slot: SkinSlot, label: string) {
    const worn = equipped.find((e) => e.slot === slot)?.item_id ?? null
    const preview = (itemId: string | null) =>
      slot === 'clock' ? (
        <div className="cat-stage pixel-inset flex justify-center py-1">
          <AnalogClock progress={0.4} skin={itemId ? clockSkin(itemId) : BASE_CLOCK} className="size-32" />
        </div>
      ) : (
        <div className="cat-stage pixel-inset px-2 py-3">
          <XpBar level={level} progress={0.6} label="" skin={itemId ? xpBarSkin(itemId) : BASE_XP_BAR} />
        </div>
      )
    const entries = [
      { id: null as string | null, name: slot === 'clock' ? 'Base Clock' : 'Base XP Bar' },
      ...owned.filter((x) => x.item.category === slot).map((x) => ({ id: x.item.id as string | null, name: x.item.name })),
    ]
    return (
      <Group label={label} wide={slot === 'xp_bar'}>
        {entries.map(({ id, name }) => {
          const key = `${slot}:${id ?? 'base'}`
          return (
            <Card key={key} color="var(--line)">
              {preview(id)}
              <Name name={name} />
              <EquipBtn
                equipped={worn === id}
                busy={busyKey === key}
                disabled={busyKey !== null}
                onEquip={() => act(key, () => api.equipCosmetic(slot, id))}
              />
            </Card>
          )
        })}
      </Group>
    )
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      {/* Outfit preview */}
      <section className="pixel-box flex flex-col gap-3 p-4 lg:sticky lg:top-4" aria-label="Current outfit">
        <h2 className="font-pixel text-xs">YOUR CAT</h2>
        <CatStage
          background={look.background}
          className="pixel-inset aspect-[8/5] w-full"
          overlay={
            <button
              onClick={() => setPickingBg(true)}
              className="pixel-btn absolute right-1.5 bottom-1.5 p-1"
              aria-label="Change background"
              title="Change background"
              aria-haspopup="dialog"
            >
              <img src={spriteUrl('ui/PaintBrush.png')} alt="" className="pixelated size-5" />
              {newBackgrounds > 0 && (
                <span className="absolute -top-1.5 -right-1.5 size-3 rounded-full border-2" style={{ background: '#e53935', borderColor: 'var(--line)' }} />
              )}
            </button>
          }
        >
          {(scale) => (
            <CatAvatar
              body={breedSprite(profile?.equipped_breed, catalog.items)}
              equipped={look.cosmetics}
              effects={look.effects}
              scale={scale}
            />
          )}
        </CatStage>
        <ul className="flex flex-col gap-1 text-[10px]">
          {COSMETIC_SLOTS.map(({ slot, label }) => {
            const e = equipped.find((x) => x.slot === slot)
            const item = e && find(e.item_id)
            return (
              <li key={slot} className="flex justify-between gap-2">
                <span className="text-muted">{label}</span>
                <span className="truncate text-right font-bold">
                  {item ? `${e.effect ? '★ ' : ''}${item.name.toUpperCase()}` : '-'}
                </span>
              </li>
            )
          })}
          <li className="flex justify-between gap-2">
            <span className="text-muted">BACKGROUND</span>
            <span className="truncate text-right font-bold">{wornBg ? (find(wornBg)?.name.toUpperCase() ?? '-') : 'EMPTY'}</span>
          </li>
        </ul>
      </section>

      <section className="pixel-box flex flex-col gap-5 p-4" aria-labelledby="inv-title">
        <h2 id="inv-title" className="font-pixel border-line border-b-3 pb-3 text-sm">
          INVENTORY
        </h2>

        {error && (
          <p className="text-danger pixel-inset p-2 text-center text-xs" role="alert">
            {error}
          </p>
        )}

        {/* Boxes */}
        {boxes.length > 0 && (
          <Group label="GACHA BOXES">
            {boxes.map(({ entry, item }) => (
              <Card key={item.id} color="var(--line)">
                <img src={spriteUrl(item.sprite)} alt="" className="pixelated mx-auto size-24" />
                <Name name={item.name} quantity={entry.quantity} />
                <CardBtn accent onClick={() => setOpeningBox({ box: item, owned: entry.quantity })}>
                  OPEN
                </CardBtn>
              </Card>
            ))}
          </Group>
        )}

        {/* Breeds: base cat is always owned */}
        <Group label="CAT BREEDS">
          <Card color="var(--line)">
            <div className="cat-stage pixel-inset flex justify-center py-1">
              <CatAvatar body={BASE_CAT.sprite} scale={1.5} />
            </div>
            <Name name={BASE_CAT.name} />
            <EquipBtn
              equipped={profile?.equipped_breed === null}
              busy={busyKey === 'breed:base'}
              disabled={busyKey !== null}
              onEquip={() => act('breed:base', () => api.equipBreed(null))}
            />
          </Card>
          {breeds.map(({ item }) => (
            <Card key={item.id} color="var(--line)">
              <div className="cat-stage pixel-inset flex justify-center py-1">
                <CatAvatar body={item.sprite} scale={1.5} />
              </div>
              <Name name={item.name} />
              <EquipBtn
                equipped={profile?.equipped_breed === item.id}
                busy={busyKey === `breed:${item.id}`}
                disabled={busyKey !== null}
                onEquip={() => act(`breed:${item.id}`, () => api.equipBreed(item.id))}
              />
            </Card>
          ))}
        </Group>

        {skinGroup('clock', 'CLOCKS')}
        {skinGroup('xp_bar', 'XP BARS')}

        {/* Cosmetics, one group per type, sorted by rarity or newest */}
        <div className="border-line flex flex-wrap items-center justify-between gap-2 border-t-3 pt-4">
          <h3 className="font-pixel text-xs">CAT COSMETICS</h3>
          <div className="flex items-center gap-1.5" role="group" aria-label="Sort cosmetics">
            <span className="text-muted text-[9px]">SORT</span>
            {(
              [
                ['rarity', 'RARITY'],
                ['new', 'NEWEST'],
              ] as const
            ).map(([key, text]) => (
              <button
                key={key}
                onClick={() => setSort(key)}
                aria-pressed={sort === key}
                className={`pixel-btn px-2 py-1 text-[9px] ${sort === key ? 'pixel-btn-accent' : ''}`}
              >
                {text}
              </button>
            ))}
          </div>
        </div>
        {COSMETIC_SLOTS.map(({ slot, label }) => {
          const items = owned.filter((x) => x.item.category === slot).sort(sort === 'new' ? byNewest : byRarity)
          const worn = equipped.find((e) => e.slot === slot)
          return (
            <Group key={slot} label={label}>
              {items.length === 0 && <p className="text-muted col-span-full text-[10px]">NONE YET - OPEN A GACHA BOX!</p>}
              {items.map(({ entry, item }) => {
                const key = `${item.id}:${entry.effect}`
                const isWorn = worn?.item_id === item.id && worn.effect === entry.effect
                return (
                  <Card key={key} color={borderColor(item.rarity, entry.effect)} isNew={!entry.equipped_once}>
                    <div className="bg-inset mx-auto rounded-[3px]">
                      <ItemIcon item={item} effect={entry.effect || null} size={96} />
                    </div>
                    <Name name={item.name} quantity={entry.quantity} />
                    <div className="text-center text-[9px] font-bold">
                      {entry.effect ? (
                        <span style={{ color: RARITY_COLORS.unusual }}>★ {EFFECT_LABELS[entry.effect]}</span>
                      ) : (
                        item.rarity && <span style={{ color: RARITY_COLORS[item.rarity] }}>{RARITY_LABELS[item.rarity]}</span>
                      )}
                    </div>
                    <EquipBtn
                      equipped={isWorn}
                      busy={busyKey === key}
                      disabled={busyKey !== null}
                      allowUnequip
                      onEquip={() => act(key, () => api.equipCosmetic(slot as CosmeticSlot, item.id, entry.effect))}
                      onUnequip={() => act(key, () => api.equipCosmetic(slot as CosmeticSlot, null))}
                    />
                  </Card>
                )
              })}
            </Group>
          )
        })}
      </section>

      {pickingBg && (
        <BackgroundPicker
          owned={owned}
          worn={wornBg}
          busyId={busyKey?.startsWith('bg:') ? (busyKey === 'bg:' ? null : busyKey.slice(3)) : undefined}
          onPick={(id) => void act(`bg:${id ?? ''}`, () => api.equipCosmetic('background', id))}
          onClose={() => setPickingBg(false)}
        />
      )}

      {openingBox && (
        <CaseOpening
          box={openingBox.box}
          owned={openingBox.owned}
          catalog={catalog}
          onChanged={onChanged}
          onClose={() => setOpeningBox(null)}
        />
      )}
    </div>
  )
}

type CosmeticSort = 'rarity' | 'new'
type Owned = { entry: InventoryEntry; item: CatalogItem }

const RARITY_RANK: Record<string, number> = { common: 1, rare: 2, ultra: 3, epic: 4, legendary: 5, bg_colour: 1, bg_art: 2, bg_animated: 3 }
/** Unusuals first, then legendary down to common, then A-Z. */
const byRarity = (a: Owned, b: Owned) =>
  Number(!!b.entry.effect) - Number(!!a.entry.effect) ||
  (RARITY_RANK[b.item.rarity ?? ''] ?? 0) - (RARITY_RANK[a.item.rarity ?? ''] ?? 0) ||
  a.item.name.localeCompare(b.item.name)
/** Most recently obtained first. */
const byNewest = (a: Owned, b: Owned) => b.entry.acquired_at.localeCompare(a.entry.acquired_at) || byRarity(a, b)

function Group({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div>
      <h3 className="font-pixel mb-3 text-xs">{label}</h3>
      <div className={`grid gap-3 ${wide ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4'}`}>
        {children}
      </div>
    </div>
  )
}

function Card({ color, isNew = false, children }: { color: string; isNew?: boolean; children: ReactNode }) {
  return (
    <div
      className="bg-panel-alt relative flex flex-col gap-2 rounded-[3px] border-3 border-b-[6px] p-2 shadow-[3px_3px_0_var(--line)]"
      style={{ borderColor: color }}
    >
      {isNew && (
        <span
          className="font-pixel absolute -top-2 -right-2 z-10 rounded-[2px] border-2 px-1.5 py-0.5 text-[9px] text-white"
          style={{ background: '#e53935', borderColor: 'var(--line)', textShadow: '1px 1px 0 #1e1b2e' }}
        >
          NEW
        </span>
      )}
      {children}
    </div>
  )
}

function Name({ name, quantity }: { name: string; quantity?: number }) {
  return (
    <div className="flex items-center justify-center gap-1.5 text-center text-[10px] font-bold">
      <span className="truncate">{name.toUpperCase()}</span>
      {quantity !== undefined && quantity > 1 && (
        <span className="bg-screen text-screen-text shrink-0 rounded-[2px] px-1">x{quantity}</span>
      )}
    </div>
  )
}

function CardBtn({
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
      className={`pixel-btn mt-auto w-full py-1.5 text-[10px] ${accent ? 'pixel-btn-accent' : ''}`}
    >
      {children}
    </button>
  )
}

function EquipBtn({
  equipped,
  busy,
  disabled,
  allowUnequip = false,
  onEquip,
  onUnequip,
}: {
  equipped: boolean
  busy: boolean
  disabled: boolean
  allowUnequip?: boolean
  onEquip: () => void
  onUnequip?: () => void
}) {
  if (equipped) {
    return allowUnequip ? (
      <CardBtn onClick={onUnequip} disabled={disabled}>
        {busy ? '...' : 'UNEQUIP'}
      </CardBtn>
    ) : (
      <CardBtn disabled>EQUIPPED</CardBtn>
    )
  }
  return (
    <CardBtn onClick={onEquip} disabled={disabled} accent>
      {busy ? '...' : 'EQUIP'}
    </CardBtn>
  )
}
