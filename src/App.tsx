import { useEffect, useRef, useState } from 'react'
import { CatCard } from './components/CatCard'
import { TimerCard } from './components/TimerCard'
import { TopBar, type Tab } from './components/TopBar'
import { LoginPage } from './features/auth/LoginPage'
import { logout, useAuth } from './features/auth/useAuth'
import { buildLook } from './core/cosmetics'
import { levelFromTotalXp } from './core/progression'
import { equippedSkins } from './core/skins'
import { playSound } from './lib/sound'
import { InventoryPage } from './features/inventory/InventoryPage'
import { MusicPanel } from './features/music/MusicPanel'
import { music } from './features/music/musicPlayer'
import { usePlayer } from './features/player/usePlayer'
import { breedSprite } from './features/shop/breeds'
import { ShopPage } from './features/shop/ShopPage'
import { useCatalog } from './features/shop/useCatalog'
import { useTheme, type Theme } from './features/theme/useTheme'
import { usePomodoro } from './features/timer/usePomodoro'

export default function App() {
  const { session, loading } = useAuth()
  const { theme, toggle } = useTheme()

  if (loading) {
    return <div className="font-pixel flex min-h-dvh items-center justify-center text-xs">LOADING...</div>
  }
  if (!session) return <LoginPage theme={theme} onToggleTheme={toggle} />
  // key: remount everything if a different player logs in.
  return <Home key={session.user.id} userId={session.user.id} theme={theme} onToggleTheme={toggle} />
}

interface HomeProps {
  userId: string
  theme: Theme
  onToggleTheme: () => void
}

const TABS: Tab[] = ['home', 'shop', 'inventory']

/** Current tab lives in the URL hash (#shop) so a refresh stays on the same page. */
function tabFromHash(): Tab {
  const t = window.location.hash.slice(1) as Tab
  return TABS.includes(t) ? t : 'home'
}

function Home({ userId, theme, onToggleTheme }: HomeProps) {
  const { profile, inventory, equipped, error, refresh } = usePlayer(userId)
  const catalog = useCatalog()
  // The timer lives here (not in a tab), so it keeps running while you shop.
  const pomo = usePomodoro({ onFocusEnded: refresh })
  const studying = pomo.timer.mode === 'focus' && pomo.timer.status === 'running'
  const [tab, setTab] = useState<Tab>(tabFromHash)
  const look = buildLook(equipped, catalog.items)
  const skins = equippedSkins(equipped)

  // Level-up sound: only when the level rises while you're here, not on load.
  const level = profile ? levelFromTotalXp(profile.total_xp).level : null
  const lastLevel = useRef<number | null>(null)
  useEffect(() => {
    if (level === null) return
    if (lastLevel.current !== null && level > lastLevel.current) playSound('level-up')
    lastLevel.current = level
  }, [level])

  function navigate(next: Tab) {
    setTab(next)
    const url = next === 'home' ? window.location.pathname + window.location.search : '#' + next
    window.history.replaceState(null, '', url)
    window.scrollTo(0, 0)
  }

  return (
    <div className="safe-area mx-auto flex min-h-dvh max-w-5xl flex-col gap-4 px-3 sm:px-4">
      <TopBar tab={tab} onNavigate={navigate} theme={theme} onToggleTheme={onToggleTheme} onLogout={() => {
          music.stopAll()
          void logout()
        }} />

      {tab === 'shop' && (
        <main>
          <ShopPage
            profile={profile}
            inventory={inventory}
            catalog={catalog}
            onChanged={refresh}
            onGoToInventory={() => navigate('inventory')}
          />
        </main>
      )}

      {tab === 'inventory' && (
        <main>
          <InventoryPage
            profile={profile}
            inventory={inventory}
            equipped={equipped}
            catalog={catalog}
            onChanged={refresh}
          />
        </main>
      )}

      {tab === 'home' && (
        /* Wireframe layout: cat card (left) + timer (centre).
           The right column (chat, fishtank) and the study group panel are
           added in their own milestones. */
        <main className="grid items-start gap-4 lg:grid-cols-2">
          {/* Left column: cat, then music under it */}
          <div className="flex flex-col gap-4">
            <CatCard
              profile={profile}
              catSprite={breedSprite(profile?.equipped_breed, catalog.items)}
              look={look}
              error={error}
              studying={studying}
              xpBarSkin={skins.xpBar}
            />
            <MusicPanel />
          </div>
          <TimerCard pomo={pomo} clockSkin={skins.clock} />
        </main>
      )}
    </div>
  )
}
