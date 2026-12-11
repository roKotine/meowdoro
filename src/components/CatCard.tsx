import type { Look } from '../core/cosmetics'
import type { XpBarSkin } from '../core/skins'
import { levelFromTotalXp, MAX_LEVEL } from '../core/progression'
import type { Profile } from '../lib/api'
import { CatAvatar } from './CatAvatar'
import { CoinIcon } from './CoinIcon'
import { XpBar } from './XpBar'

interface Props {
  profile: Profile | null
  /** Sprite of the equipped breed (path under public/sprites/). */
  catSprite: string
  /** Worn cosmetics + Unusual effects. */
  look: Look
  /** Error text if the profile failed to load. */
  error: string | null
  studying: boolean
  xpBarSkin: XpBarSkin
  /** When the player levelled up (ms), for the level-up effect. */
  levelUpAt: number | null
}

/** Left card from the wireframe: name | coins, the cat, level + XP bar. */
export function CatCard({ profile, catSprite, look, error, studying, xpBarSkin, levelUpAt }: Props) {
  const info = levelFromTotalXp(profile?.total_xp ?? 0)
  const atMax = info.level >= MAX_LEVEL
  const progress = atMax ? 1 : info.xpIntoLevel / info.xpForThisLevel

  return (
    <section className="pixel-box flex flex-col overflow-hidden" aria-label="Your cat">
      {/* Name | MeowCoins */}
      <div className="bg-panel-alt border-line grid grid-cols-2 border-b-3">
        <div className="border-line min-w-0 border-r-3 p-3">
          <div className="text-muted text-[10px]">SCHOLAR</div>
          <div className="truncate text-sm font-bold">{profile?.username ?? '...'}</div>
        </div>
        <div className="min-w-0 p-3">
          <div className="text-muted text-[10px]">MEOW COINS</div>
          <div className="flex items-center gap-1.5 text-sm font-bold">
            <CoinIcon />
            <span className="truncate">{profile ? profile.coins.toLocaleString() : '...'}</span>
          </div>
        </div>
      </div>

      {/* Cat stage */}
      <div className="cat-stage flex min-h-64 flex-1 flex-col items-center justify-center gap-3 p-6">
        <CatAvatar
          body={catSprite}
          equipped={look.cosmetics}
          effects={look.effects}
          scale={4}
          levelUpAt={levelUpAt}
          className={studying ? 'animate-bob' : ''}
        />
        {error && <p className="text-danger text-center text-xs">{error}</p>}
      </div>

      {/* Level + XP bar */}
      <div className="bg-panel-alt border-line border-t-3 px-2 pt-2 pb-3">
        <XpBar level={info.level} progress={progress} label={`Level ${info.level}, XP to next level`} skin={xpBarSkin} />
        <div className="text-muted mt-1 flex justify-between px-2 text-[10px]">
          <span>{atMax ? 'MAX LEVEL' : `${info.xpIntoLevel} / ${info.xpForThisLevel} XP`}</span>
          <span>{((profile?.total_focus_minutes ?? 0) / 60).toFixed(1)} H STUDIED</span>
        </div>
      </div>
    </section>
  )
}
