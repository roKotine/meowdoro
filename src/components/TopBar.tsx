import type { ReactNode } from 'react'
import { spriteUrl } from './CatAvatar'
import type { Theme } from '../features/theme/useTheme'
import { SettingsButton } from './SettingsDialog'

export type Tab = 'home' | 'shop' | 'inventory' | 'fishing'

interface Props {
  tab: Tab
  onNavigate: (tab: Tab) => void
  theme: Theme
  onToggleTheme: () => void
  onLogout: () => void
  /** True while focusing: only HOME can be opened (the rest unlock on breaks). */
  locked: boolean
}

/**
 * Top navigation bar. Market, Trading, Guild and Friends tabs get
 * added here in their own milestones.
 */
export function TopBar({ tab, onNavigate, theme, onToggleTheme, onLogout, locked }: Props) {
  return (
    <header className="pixel-box flex flex-wrap items-center gap-2 p-2">
      <span className="font-pixel hidden px-1 text-xs tracking-wider md:block">MEOWDORO</span>

      <nav aria-label="Main" className="flex flex-wrap items-center gap-1.5">
        <TabButton active={tab === 'home'} onClick={() => onNavigate('home')}>
          <HomeIcon />
          HOME
        </TabButton>
        <TabButton locked={locked} active={tab === 'shop'} onClick={() => onNavigate('shop')}>
          <ShopIcon />
          SHOP
        </TabButton>
        <TabButton locked={locked} active={tab === 'inventory'} onClick={() => onNavigate('inventory')}>
          <BagIcon />
          INVENTORY
        </TabButton>
        <TabButton locked={locked} active={tab === 'fishing'} onClick={() => onNavigate('fishing')}>
          <FishIcon />
          FISHING
        </TabButton>
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        <SettingsButton theme={theme} onToggleTheme={onToggleTheme} />
        <button onClick={onLogout} className="pixel-btn px-3 py-1.5 text-xs">
          LOG OUT
        </button>
      </div>
    </header>
  )
}

function TabButton({
  active,
  onClick,
  locked = false,
  children,
}: {
  active: boolean
  onClick: () => void
  locked?: boolean
  children: ReactNode
}) {
  return (
    <button
      onClick={onClick}
      disabled={locked}
      title={locked ? 'Stay focused! Unlocks on your break.' : undefined}
      aria-current={active ? 'page' : undefined}
      className={`pixel-btn flex items-center gap-2 px-3 py-1.5 text-xs ${active ? 'pixel-btn-accent' : ''}`}
    >
      {children}
    </button>
  )
}

function HomeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M8 1L1 7h2v7h4v-4h2v4h4V7h2L8 1z" />
    </svg>
  )
}

function ShopIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M2 2h12v3H2zM3 6h10v8H9v-4H7v4H3z" />
    </svg>
  )
}

function FishIcon() {
  return <img src={spriteUrl('fishing/fishing_tab_icon.png')} alt="" width={16} height={16} draggable={false} className="pixelated" />
}

function BagIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M5 1h6v2h3v12H2V3h3zm2 2h2V3H7zM5 7v2h6V7z" />
    </svg>
  )
}
