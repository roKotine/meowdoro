import { useEffect, useRef, useState } from 'react'
import { BreakEndingBanner } from './components/BreakEndingBanner'
import { CatCard } from './components/CatCard'
import { GainText } from './components/GainText'
import { loadLevelUpGif } from './components/LevelUpEffect'
import { TimerCard } from './components/TimerCard'
import { TopBar, type Tab } from './components/TopBar'
import { LoginPage } from './features/auth/LoginPage'
import { logout, useAuth } from './features/auth/useAuth'
import { buildLook } from './core/cosmetics'
import { levelFromTotalXp } from './core/progression'
import { clockSkin, equippedSkins, xpBarSkin } from './core/skins'
import { spriteUrl } from './components/CatAvatar'
import { api } from './lib/api'
import { preloadImages, useImagesReady } from './lib/preloadImages'
import { playSound } from './lib/sound'
import { useGains } from './lib/useGains'
import { FishingPage } from './features/fishing/FishingPage'
import { InventoryPage } from './features/inventory/InventoryPage'
import { MusicPanel } from './features/music/MusicPanel'
import { music } from './features/music/musicPlayer'
import { usePlayer } from './features/player/usePlayer'
import { breedSprite } from './features/shop/breeds'
import { ShopPage } from './features/shop/ShopPage'
import { useCatalog } from './features/shop/useCatalog'
import { useTheme, type Theme } from './features/theme/useTheme'
import { usePomodoro } from './features/timer/usePomodoro'
import { TodoCard } from './features/todo/TodoCard'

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

const TABS: Tab[] = ['home', 'shop', 'inventory', 'fishing']

/** Small sprites on the top bar and HOME screen: loaded before the page shows. */
const HOME_SPRITES = [
  'ui/coin.png',
  'ui/Option.png',
  'fishing/fishing_tab_icon.png',
  'todo/Add.png',
  'todo/Checkbox_Empty.png',
  'todo/Checkbox_ticked.png',
  'todo/Trash_Can.png',
  ...['disc', 'play', 'pause', 'skip', 'knob', 'rain', 'fireplace', 'windy', 'night'].map((n) => `music/${n}.png`),
  ...['ball-empty', 'ball-current', 'ball-done'].map((n) => `ui/${n}.png`),
]

/** Sprites not listed in the database, preloaded after the page opens. */
const EXTRA_SPRITES = [
  ...['Fishing_bg', 'Bobber', 'BobberDipped', 'Bite', 'reel_bar', 'fish_icon_in_bar', 'catch_zone_9x30', 'branch_rod_64x64',
    'bait_jar', 'Wiggly_Worm', 'fish_diary_icon', 'fishing_tab_icon', 'Locked'].map((n) => `fishing/${n}.png`),
  ...['Add', 'Checkbox_Empty', 'Checkbox_ticked', 'Trash_Can'].map((n) => `todo/${n}.png`),
  ...['Option', 'Sleep', 'SpeakerMute', 'SpeakerOn', 'Sun', 'PaintBrush', 'ball-current', 'ball-done', 'ball-empty'].map((n) => `ui/${n}.png`),
]

/** Current tab lives in the URL hash (#shop) so a refresh stays on the same page. */
function tabFromHash(): Tab {
  const t = window.location.hash.slice(1) as Tab
  return TABS.includes(t) ? t : 'home'
}

function Home({ userId, theme, onToggleTheme }: HomeProps) {
  const { profile, inventory, equipped, error, refresh, patchProfile } = usePlayer(userId)
  const catalog = useCatalog()
  // The timer lives here (not in a tab), so it keeps running while you shop.
  const { gains, showGain } = useGains()
  const pomo = usePomodoro({
    onFocusEnded: (claimed) => {
      void refresh()
      // Float the rewards up on the home screen.
      if (claimed?.total) showGain('coins', claimed.total)
      if (claimed?.xp) showGain('xp', claimed.xp)
      if (claimed?.worms) showGain('worms', claimed.worms)
    },
  })
  const studying = pomo.running && pomo.phase?.kind === 'focus'
  // During focus (running or paused) only HOME is open; breaks unlock the rest.
  const focusLock = pomo.phase?.kind === 'focus' && !pomo.summary
  const [tab, setTab] = useState<Tab>(tabFromHash)
  const look = buildLook(equipped, catalog.items)
  const skins = equippedSkins(equipped)
  const catBody = breedSprite(profile?.equipped_breed, catalog.items)

  // Wait for the player's data and the images of their own look (cat, outfit,
  // clock, XP bar) before showing the page, so nothing pops in or flashes the
  // default look first.
  const dataLoaded = (profile !== null && (catalog.items.length > 0 || catalog.error !== null)) || error !== null
  const lookImagesReady = useImagesReady(
    dataLoaded
      ? [catBody, ...Object.values(look.cosmetics), ...(look.background ? [look.background] : []), skins.clock.sprite, skins.xpBar.frame, skins.xpBar.fill, ...HOME_SPRITES].map(
          spriteUrl,
        )
      : [],
  )
  const ready = dataLoaded && lookImagesReady

  // Then fetch every other sprite in the background (shop, inventory, fishing).
  useEffect(() => {
    if (!ready) return
    const items = catalog.items
    const sprites = [
      ...items.map((i) => i.sprite),
      ...catalog.gacha.boxes.map((b) => b.open_sprite),
      ...items.filter((i) => i.category === 'clock').map((i) => clockSkin(i.id).sprite),
      ...items.filter((i) => i.category === 'xp_bar').flatMap((i) => [xpBarSkin(i.id).frame, xpBarSkin(i.id).fill]),
      ...EXTRA_SPRITES,
    ]
    void preloadImages(sprites.map(spriteUrl))
    // Fish pictures come from the database.
    api
      .getFishingData()
      .then((d) => preloadImages(d.fish.map((fish) => spriteUrl(fish.sprite))))
      .catch(() => {})
  }, [ready, catalog.items, catalog.gacha.boxes])

  // Level-up sound: only when the level rises while you're here, not on load.
  const level = profile ? levelFromTotalXp(profile.total_xp).level : null
  const lastLevel = useRef<number | null>(null)
  // When the level last went up (ms): the cat plays the level-up effect.
  const [levelUpAt, setLevelUpAt] = useState<number | null>(null)
  useEffect(() => {
    if (level === null) return
    if (lastLevel.current !== null && level > lastLevel.current) {
      playSound('level-up')
      setLevelUpAt(Date.now())
    }
    lastLevel.current = level
  }, [level])
  useEffect(() => {
    void loadLevelUpGif().catch(() => {})
  }, [])

  // Focus time started (or the break ended): back to HOME. Leaving the fishing
  // tab reels the line in, and the server gives the worm back.
  useEffect(() => {
    if (!focusLock || tab === 'home') return
    setTab('home')
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    window.scrollTo(0, 0)
  }, [focusLock, tab])

  function navigate(next: Tab) {
    if (focusLock && next !== 'home') return
    setTab(next)
    const url = next === 'home' ? window.location.pathname + window.location.search : '#' + next
    window.history.replaceState(null, '', url)
    window.scrollTo(0, 0)
  }

  if (!ready) {
    return <div className="font-pixel flex min-h-dvh items-center justify-center text-xs">LOADING...</div>
  }

  return (
    <div className="safe-area mx-auto flex min-h-dvh max-w-5xl flex-col gap-4 px-3 sm:px-4">
      <BreakEndingBanner phase={pomo.phase} running={pomo.running} />
      <GainText gains={gains} className="fixed top-[38%] left-1/2 z-[60] -translate-x-1/2" />
      <TopBar tab={tab} locked={focusLock} onNavigate={navigate} theme={theme} onToggleTheme={onToggleTheme} onLogout={() => {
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

      {tab === 'fishing' && (
        <main>
          <FishingPage
            profile={profile}
            levelUpAt={levelUpAt}
            catBody={catBody}
            look={look}
            onChanged={refresh}
            onProfilePatch={patchProfile}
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
              levelUpAt={levelUpAt}
              catSprite={catBody}
              look={look}
              error={error}
              studying={studying}
              xpBarSkin={skins.xpBar}
            />
            <MusicPanel />
          </div>
          {/* Right column: timer, then the to-do list under it */}
          <div className="flex flex-col gap-4">
            <TimerCard pomo={pomo} clockSkin={skins.clock} />
            <TodoCard />
          </div>
        </main>
      )}
    </div>
  )
}
