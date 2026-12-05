import { levelFromTotalXp, MAX_LEVEL } from '../core/progression'
import type { Profile } from '../lib/api'
import { CatAvatar } from './CatAvatar'

interface Props {
  profile: Profile | null
  /** Error text if the profile failed to load. */
  error: string | null
  studying: boolean
}

/** Left card from the wireframe: name | coins, the cat, level + XP bar. */
export function CatCard({ profile, error, studying }: Props) {
  const info = levelFromTotalXp(profile?.total_xp ?? 0)
  const pct = info.level >= MAX_LEVEL ? 100 : (info.xpIntoLevel / info.xpForThisLevel) * 100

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
            <span className="bg-coin border-line inline-block size-3 shrink-0 rounded-full border-2" aria-hidden="true" />
            <span className="truncate">{profile ? profile.coins.toLocaleString() : '...'}</span>
          </div>
        </div>
      </div>

      {/* Cat stage */}
      <div className="cat-stage flex min-h-64 flex-1 flex-col items-center justify-center gap-3 p-6">
        <CatAvatar scale={4} className={studying ? 'animate-bob' : ''} />
        {error && <p className="text-danger text-center text-xs">{error}</p>}
      </div>

      {/* Level + XP bar */}
      <div className="bg-panel-alt border-line border-t-3 p-3">
        <div className="mb-1.5 flex justify-between text-[11px] font-bold">
          <span>
            LEVEL {info.level} / {MAX_LEVEL}
          </span>
          <span>{info.level >= MAX_LEVEL ? 'MAX' : `${info.xpIntoLevel} / ${info.xpForThisLevel} XP`}</span>
        </div>
        <div
          className="bg-inset border-line h-4 w-full overflow-hidden border-2"
          role="progressbar"
          aria-label="XP to next level"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pct)}
        >
          <div className="bg-xp h-full transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </div>
        <div className="text-muted mt-1.5 text-right text-[10px]">
          {((profile?.total_focus_minutes ?? 0) / 60).toFixed(1)} H STUDIED
        </div>
      </div>
    </section>
  )
}
