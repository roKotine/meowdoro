import { useState, type ReactNode } from 'react'
import { spriteUrl } from '../../components/CatAvatar'
import type { Look } from '../../core/cosmetics'
import { SHINY_TEXT, TIER_COLORS, TIER_LABELS, TIER_ORDER } from '../../core/fishing'
import { levelFromTotalXp } from '../../core/progression'
import { type LandResult, type Profile, type RodDef } from '../../lib/api'
import { BaitDialog } from './BaitDialog'
import { CatchDialog } from './CatchDialog'
import { FishBucket } from './FishBucket'
import { FishDiary } from './FishDiary'
import { FishingScene } from './FishingScene'
import { GainText } from '../../components/GainText'
import { useFishing } from './useFishing'

interface Props {
  profile: Profile | null
  /** When the player levelled up (ms), for the level-up effect. */
  levelUpAt: number | null
  catBody: string
  look: Look
  onChanged: () => Promise<void>
  /** Apply fields from a server reply (bait / coins) without reloading. */
  onProfilePatch: (fields: Partial<Profile>) => void
}

/**
 * Fishing tab (wireframe): minigame + fish tank on the left,
 * gear (rod, bobber, diary) + fish bucket on the right.
 */
export function FishingPage({ profile, levelUpAt, catBody, look, onChanged, onProfilePatch }: Props) {
  const fishing = useFishing(onChanged)
  const [caught, setCaught] = useState<LandResult | null>(null)
  const [diaryOpen, setDiaryOpen] = useState(false)
  const rod = fishing.data?.rods[0]
  const caughtFish = caught && fishing.fishById.get(caught.fish_id)
  /** The BAIT window: closed, opened from the jar, or opened by OUT OF BAIT. */
  const [baitOpen, setBaitOpen] = useState<false | 'jar' | 'empty'>(false)

  function onLanded(result: LandResult) {
    setCaught(result)
    void fishing.refresh()
    // XP (and a level-up) is shown when the catch window closes, so it isn't hidden behind it.
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex flex-col gap-4">
        {rod ? (
          <FishingScene
            rodId={rod.id}
            rodSprite={rod.sprite}
            catBody={catBody}
            look={look}
            playerName={profile?.username ?? ''}
            level={profile ? levelFromTotalXp(profile.total_xp).level : null}
            levelUpAt={levelUpAt}
            active={!caught && !diaryOpen && !baitOpen}
            bait={profile?.bait ?? null}
            onBait={(bait) => onProfilePatch({ bait })}
            onOutOfBait={() => setBaitOpen('empty')}
            onLanded={onLanded}
          />
        ) : (
          <section className="pixel-box flex aspect-[256/144] items-center justify-center text-xs">
            {fishing.error ?? 'LOADING...'}
          </section>
        )}

        {/* On phones the tank goes to the bottom, under the bucket */}
        <FishTank className="hidden lg:block" />
      </div>

      <div className="flex flex-col gap-4">
        {rod && fishing.data && (
          <GearPanel
            rod={rod}
            shinyChance={fishing.data.settings.shiny_chance}
            bait={profile?.bait ?? null}
            onOpenBait={() => setBaitOpen('jar')}
            onOpenDiary={() => setDiaryOpen(true)}
          />
        )}
        <FishBucket fishing={fishing} coins={profile?.coins ?? null} />
        <FishTank className="lg:hidden" />
      </div>

      {caught && caughtFish && (
        <CatchDialog
          result={caught}
          fish={caughtFish}
          selling={fishing.selling !== null}
          onKeep={() => {
            if (caught.xp > 0) fishing.showGain('xp', caught.xp)
            void onChanged()
            setCaught(null)
          }}
          onSell={async () => {
            await fishing.sellOne(caught.id)
            if (caught.xp > 0) fishing.showGain('xp', caught.xp)
            setCaught(null)
          }}
        />
      )}

      {baitOpen && fishing.data && (
        <BaitDialog
          bait={profile?.bait ?? null}
          coins={profile?.coins ?? null}
          settings={fishing.data.settings}
          outOfBait={baitOpen === 'empty' && (profile?.bait ?? 0) <= 0}
          onBought={(r) => {
            onProfilePatch({ bait: r.bait, coins: r.coins })
            fishing.showGain('worms', r.bought)
          }}
          onClose={() => setBaitOpen(false)}
        />
      )}

      {/* +MEOWCOINS / +XP / +WORMS, floating in the middle of the screen (above dialogs) */}
      <GainText gains={fishing.gains} className="fixed top-[38%] left-1/2 z-[60] -translate-x-1/2" />

      {diaryOpen && fishing.data && (
        <FishDiary fish={fishing.data.fish} records={fishing.records} onClose={() => setDiaryOpen(false)} />
      )}
    </div>
  )
}

function FishTank({ className }: { className: string }) {
  return (
    <section className={`pixel-box p-4 ${className}`} aria-label="Fish tank">
      <h2 className="font-pixel mb-3 text-xs">FISH TANK</h2>
      <div className="pixel-inset text-muted flex min-h-40 items-center justify-center text-[10px]">COMING SOON</div>
    </section>
  )
}

/** Equipped rod + bobber, the rod's catch chances, and the diary button. */
function GearPanel({
  rod,
  shinyChance,
  bait,
  onOpenBait,
  onOpenDiary,
}: {
  rod: RodDef
  /** 0.001 = 0.1% */
  shinyChance: number
  bait: number | null
  onOpenBait: () => void
  onOpenDiary: () => void
}) {
  return (
    <section className="pixel-box flex flex-col gap-3 p-3" aria-labelledby="gear-title">
      <h2 id="gear-title" className="font-pixel border-line border-b-3 pb-2 text-xs">
        GEAR
      </h2>
      <div className="grid grid-cols-2 gap-2">
        <GearSlot label="ROD" name={rod.name}>
          <img src={spriteUrl(rod.sprite)} alt="" className="pixelated size-16" />
        </GearSlot>
        <GearSlot label="BOBBER" name="Classic Bobber">
          <img src={spriteUrl('fishing/Bobber.png')} alt="" className="pixelated size-8" />
        </GearSlot>
      </div>

      <div className="flex items-end gap-2">
        <dl className="pixel-inset flex flex-1 flex-col gap-0.5 p-2 text-[9px]" aria-label="Catch chances">
          <div className="text-muted mb-0.5">CATCH CHANCES</div>
          {TIER_ORDER.filter((t) => rod.odds[t] !== undefined).map((t) => (
            <div key={t} className="flex justify-between gap-2">
              <dt className="font-bold" style={{ color: TIER_COLORS[t] }}>
                {TIER_LABELS[t]}
              </dt>
              <dd>{rod.odds[t]}%</dd>
            </div>
          ))}
          <div className="border-line mt-1 flex justify-between gap-2 border-t-2 pt-1" title="Any fish (not trash) can be shiny">
            <dt className="font-bold" style={{ color: SHINY_TEXT }}>
              ★ SHINY
            </dt>
            <dd>{+(shinyChance * 100).toFixed(3)}%</dd>
          </div>
        </dl>
        <div className="flex shrink-0 flex-col gap-2">
          <button
            onClick={onOpenBait}
            className={`pixel-btn flex size-16 flex-col items-center justify-center gap-1 text-[9px] ${bait === 0 ? 'text-danger' : ''}`}
            aria-label={`Bait: ${bait ?? '...'} Wiggly Worms. Open to buy more`}
            title="Bait"
          >
            <img src={spriteUrl('fishing/bait_jar.png')} alt="" draggable={false} className="pixelated size-8" />
            <span>x{bait === null ? '...' : bait.toLocaleString()}</span>
          </button>
          <button
            onClick={onOpenDiary}
            className="pixel-btn flex size-16 flex-col items-center justify-center gap-1 text-[9px]"
            aria-label="Open the fish diary"
          >
            <DiaryIcon />
            DIARY
          </button>
        </div>
      </div>
    </section>
  )
}

function GearSlot({ label, name, children }: { label: string; name: string; children: ReactNode }) {
  return (
    <div className="bg-panel-alt border-line flex flex-col items-center gap-1 rounded-[3px] border-3 p-2 text-center">
      <span className="text-muted text-[9px]">{label}</span>
      <div className="cat-stage pixel-inset flex size-20 items-center justify-center">{children}</div>
      <span className="text-[10px] font-bold">{name.toUpperCase()}</span>
    </div>
  )
}

function DiaryIcon() {
  return <img src={spriteUrl('fishing/fish_diary_icon.png')} alt="" draggable={false} className="pixelated size-8" />
}
