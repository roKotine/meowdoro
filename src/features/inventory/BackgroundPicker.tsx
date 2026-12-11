import { useEffect, useRef } from 'react'
import { spriteUrl } from '../../components/CatAvatar'
import { RARITY_COLORS, RARITY_LABELS } from '../../core/cosmetics'
import type { CatalogItem, InventoryEntry } from '../../lib/api'

const RANK: Record<string, number> = { bg_animated: 3, bg_art: 2, bg_colour: 1 }

interface Props {
  owned: { entry: InventoryEntry; item: CatalogItem }[]
  /** Item id of the worn background, or null for empty. */
  worn: string | null
  busyId: string | null | undefined
  onPick: (itemId: string | null) => void
  onClose: () => void
}

/** Pick a background from the ones you own, or EMPTY for none. */
export function BackgroundPicker({ owned, worn, busyId, onPick, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => closeRef.current?.focus(), [])
  // Esc closes even after focus moved (a picked tile becomes disabled).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const busy = busyId !== undefined
  const list = owned
    .filter((x) => x.item.category === 'background')
    .sort((a, b) => (RANK[b.item.rarity ?? ''] ?? 0) - (RANK[a.item.rarity ?? ''] ?? 0) || a.item.sort_order - b.item.sort_order)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bg-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="pixel-box flex max-h-[90dvh] w-full max-w-2xl flex-col gap-3 p-4">
        <div className="border-line flex items-center justify-between gap-2 border-b-3 pb-3">
          <h2 id="bg-title" className="font-pixel flex items-center gap-2 text-sm">
            <img src={spriteUrl('ui/PaintBrush.png')} alt="" className="pixelated size-6" />
            BACKGROUNDS
          </h2>
          <button ref={closeRef} onClick={onClose} className="pixel-btn px-3 py-1 text-[11px]" aria-label="Close backgrounds">
            X
          </button>
        </div>

        <div className="-mr-2 grid grid-cols-2 gap-3 overflow-y-auto pr-2 sm:grid-cols-3">
          <Tile name="EMPTY" color="var(--line)" selected={worn === null} busy={busyId === null} disabled={busy} onClick={() => onPick(null)}>
            <div className="cat-stage aspect-[8/5] w-full" />
          </Tile>
          {list.map(({ entry, item }) => (
            <Tile
              key={item.id}
              name={item.name.toUpperCase()}
              color={item.rarity ? RARITY_COLORS[item.rarity] : 'var(--line)'}
              rarity={item.rarity ? RARITY_LABELS[item.rarity] : undefined}
              selected={worn === item.id}
              isNew={!entry.equipped_once}
              busy={busyId === item.id}
              disabled={busy}
              onClick={() => onPick(item.id)}
            >
              <img src={spriteUrl(item.sprite)} alt="" draggable={false} className="pixelated aspect-[8/5] w-full" />
            </Tile>
          ))}
        </div>
        {list.length === 0 && (
          <p className="text-muted text-center text-[10px]">NO BACKGROUNDS YET - GET SOME FROM THE ALPHA BG BOX IN THE SHOP!</p>
        )}
      </div>
    </div>
  )
}

function Tile({
  name,
  color,
  rarity,
  selected,
  isNew = false,
  busy,
  disabled,
  onClick,
  children,
}: {
  name: string
  color: string
  rarity?: string
  selected: boolean
  isNew?: boolean
  busy: boolean
  disabled: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || selected}
      aria-pressed={selected}
      className={`bg-panel-alt relative flex flex-col gap-1.5 rounded-[3px] border-3 border-b-[6px] p-1.5 text-left shadow-[3px_3px_0_var(--line)] disabled:cursor-default ${
        selected ? 'outline-accent outline-3 outline-offset-2' : 'hover:-translate-y-0.5'
      }`}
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
      <div className="border-line overflow-hidden rounded-[2px] border-2">{children}</div>
      <span className="truncate text-[10px] font-bold">{name}</span>
      <span className="flex items-center justify-between gap-1 text-[9px] font-bold">
        <span style={{ color }}>{rarity ?? ''}</span>
        <span className="text-muted">{busy ? '...' : selected ? 'EQUIPPED' : ''}</span>
      </span>
    </button>
  )
}
