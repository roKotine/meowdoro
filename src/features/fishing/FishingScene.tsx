import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { CatAvatar, spriteUrl } from '../../components/CatAvatar'
import { LevelBadge } from '../../components/LevelBadge'
import { WormIcon } from '../../components/WormIcon'
import type { Look } from '../../core/cosmetics'
import {
  CATCH_CHANNEL,
  CATCH_ZONE_W,
  FISH_ICON,
  PROGRESS_CHANNEL,
  rodZone,
  startFight,
  stepFight,
  type FightState,
  type FishTier,
} from '../../core/fishing'
import { api, type LandResult } from '../../lib/api'
import { playLoop, playSound } from '../../lib/sound'

/*
 * Scene layout, in pixels of the 256x144 Fishing_bg.png.
 * The cat stands on the dock (planks start at y 83). The rod sprite is 64x64
 * with its butt at (6, 58) and its tip at (59, 5); it's shifted so the butt
 * sits between the cat's hind legs (around (32, 57) on the cat).
 */
const SCENE_W = 256
const SCENE_H = 144
const CAT = { x: 24, y: 24 }
const ROD_OFFSET = { x: 26, y: -1 }
const ROD_TIP = { x: CAT.x + ROD_OFFSET.x + 59.5, y: CAT.y + ROD_OFFSET.y + 5.5 }
const BAR = { x: 226, y: 8, w: 24, h: 128 }
/** Where the bobber can land (its top-left corner). */
const WATER = { x: [122, 196], y: [98, 124] }

const CAST_MS = 650
const BITE_WINDOW_MS = 1500

type Phase = 'idle' | 'casting' | 'waiting' | 'bite' | 'fight' | 'landing'

const sprite = (name: string) => spriteUrl(`fishing/${name}`)

interface Props {
  rodId: string
  rodSprite: string
  catBody: string
  look: Look
  /** Shown above the cat: LV.7 username */
  playerName: string
  level: number | null
  levelUpAt: number | null
  /** False while a dialog is open: the keyboard is left alone. */
  active: boolean
  /** Wiggly Worms left (null = still loading). */
  bait: number | null
  /** The server says how many worms are left (after a cast / refund). */
  onBait: (bait: number) => void
  /** CAST pressed with no worms: show the bait section. */
  onOutOfBait: () => void
  onLanded: (result: LandResult) => void
}

/**
 * The fishing minigame: CAST, wait for the bite, REEL in time, then keep the
 * fish inside the green zone until the progress bar fills.
 * Space works for everything (cast, hook, hold to reel).
 */
export function FishingScene({ rodId, rodSprite, catBody, look, playerName, level, levelUpAt, active, bait, onBait, onOutOfBait, onLanded }: Props) {
  const [boxRef, width] = useWidth<HTMLDivElement>()
  const s = width / SCENE_W

  const [phase, setPhase] = useState<Phase>('idle')
  const [message, setMessage] = useState('PRESS CAST TO START FISHING')
  const [target, setTarget] = useState<{ x: number; y: number } | null>(null)
  const [flight, setFlight] = useState(0)
  const [nibble, setNibble] = useState(false)
  // The bobber bobs 1px while waiting (in JS, so the line moves with it).
  const [bobDown, setBobDown] = useState(false)
  const [splash, setSplash] = useState(0)
  const [fight, setFight] = useState<FightState | null>(null)
  const [help, setHelp] = useState(false)

  const phaseRef = useRef<Phase>('idle')
  const tierRef = useRef<FishTier>('common')
  const fightRef = useRef<FightState | null>(null)
  const holding = useRef(false)
  const timers = useRef<number[]>([])
  const raf = useRef(0)
  const onLandedRef = useRef(onLanded)
  const onBaitRef = useRef(onBait)
  const baitRef = useRef(bait)
  useEffect(() => {
    onLandedRef.current = onLanded
    onBaitRef.current = onBait
    baitRef.current = bait
  })
  const outOfBait = bait !== null && bait <= 0

  const go = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }
  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms))
  }
  const clearTimers = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    cancelAnimationFrame(raf.current)
  }

  const reset = useCallback((msg: string) => {
    clearTimers()
    holding.current = false
    fightRef.current = null
    go('idle')
    setTarget(null)
    setFight(null)
    setNibble(false)
    setBobDown(false)
    setMessage(msg)
  }, [])

  /** Take the line out of the water; the server says if the worm came back. */
  const reelInLine = useCallback(() => {
    void api
      .reelIn()
      .then((r) => onBaitRef.current(r.bait))
      .catch(() => {})
  }, [])

  const getAway = useCallback(
    (msg: string) => {
      playSound('fish-escaped')
      reelInLine()
      reset(msg)
    },
    [reset, reelInLine],
  )

  async function cast() {
    if (phaseRef.current !== 'idle') return
    if (baitRef.current !== null && baitRef.current <= 0) {
      onOutOfBait()
      return
    }
    clearTimers()
    setHelp(false)
    const spot = {
      x: Math.round(WATER.x[0] + Math.random() * (WATER.x[1] - WATER.x[0])),
      y: Math.round(WATER.y[0] + Math.random() * (WATER.y[1] - WATER.y[0])),
    }
    go('casting')
    setMessage('')
    setTarget(spot)
    setFlight(0)
    playSound('cast')

    const t0 = performance.now()
    const flying = new Promise<void>((done) => {
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / CAST_MS)
        setFlight(p)
        if (p < 1) raf.current = requestAnimationFrame(tick)
        else done()
      }
      raf.current = requestAnimationFrame(tick)
    })

    try {
      const [cast] = await Promise.all([api.castLine(), flying])
      // (the phase can change while waiting for the server)
      if ((phaseRef.current as Phase) !== 'casting') return
      tierRef.current = cast.tier
      onBaitRef.current(cast.bait)
      setSplash((n) => n + 1)
      go('waiting')
      setMessage('WAITING FOR A BITE...')

      const biteIn = Math.max(900, t0 + cast.bite_ms - performance.now())
      // A nibble or two first, to keep you on your toes.
      const nibbles = biteIn > 2600 ? 1 + Math.floor(Math.random() * 2) : 0
      for (let i = 0; i < nibbles; i++) {
        later(700 + Math.random() * (biteIn - 1600), () => {
          if (phaseRef.current !== 'waiting') return
          setNibble(true)
          later(160, () => setNibble(false))
        })
      }
      later(biteIn, () => {
        if (phaseRef.current !== 'waiting') return
        setNibble(false)
        go('bite')
        setMessage('!!! REEL IT IN !!!')
        playSound('fish-hooked')
        later(BITE_WINDOW_MS, () => {
          if (phaseRef.current === 'bite') getAway('TOO SLOW! IT GOT AWAY...')
        })
      })
    } catch (e) {
      reset(e instanceof Error ? e.message.toUpperCase() : 'COULD NOT CAST.')
    }
  }

  function reelPress() {
    const p = phaseRef.current
    if (p === 'waiting') {
      reelInLine()
      reset('TOO EARLY! NOTHING WAS BITING. (WORM RETURNED)')
    } else if (p === 'bite') {
      clearTimers()
      const f = startFight(tierRef.current, rodZone(rodId).height)
      fightRef.current = f
      setFight(f)
      holding.current = true
      go('fight')
      setMessage('KEEP THE FISH IN THE GREEN!')
    } else if (p === 'fight') {
      holding.current = true
    }
  }
  const reelRelease = () => {
    holding.current = false
  }

  async function land(perfect: boolean) {
    go('landing')
    setMessage(perfect ? 'PERFECT CATCH!' : 'LANDING IT...')
    try {
      const result = await api.landFish(perfect)
      playSound('fish-caught')
      reset('NICE CATCH! CAST AGAIN?')
      onLandedRef.current(result)
    } catch (e) {
      reset(e instanceof Error ? e.message.toUpperCase() : 'IT SLIPPED AWAY...')
    }
  }
  const landRef = useRef(land)
  useEffect(() => {
    landRef.current = land
  })

  // The fight: one physics step per frame, reeling sound while the fish is in the zone.
  useEffect(() => {
    if (phase !== 'fight') return
    let last = performance.now()
    let stopSound: (() => void) | null = null
    const tick = (now: number) => {
      const cur = fightRef.current
      if (!cur) return
      const next = stepFight(cur, tierRef.current, holding.current, (now - last) / 1000, Math.random)
      last = now
      fightRef.current = next
      setFight(next)

      if (next.inZone && next.result === 'fighting' && !stopSound) stopSound = playLoop('reeling')
      if ((!next.inZone || next.result !== 'fighting') && stopSound) {
        stopSound()
        stopSound = null
      }

      if (next.result === 'caught') void landRef.current(next.perfect && tierRef.current !== 'trash')
      else if (next.result === 'escaped') getAway('THE FISH GOT AWAY...')
      else raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf.current)
      stopSound?.()
    }
  }, [phase, getAway])

  useEffect(() => {
    if (phase !== 'waiting') return
    const id = window.setInterval(() => setBobDown((d) => !d), 700)
    return () => {
      clearInterval(id)
      setBobDown(false)
    }
  }, [phase])

  // Space: cast / hook / hold to reel.
  const castRef = useRef(cast)
  const pressRef = useRef(reelPress)
  useEffect(() => {
    castRef.current = cast
    pressRef.current = reelPress
  })
  useEffect(() => {
    if (!active) return
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && e.target.matches('input, textarea, select')
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || typing(e)) return
      e.preventDefault()
      if (e.repeat) return
      if (phaseRef.current === 'idle') void castRef.current()
      else pressRef.current()
    }
    const up = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || typing(e)) return
      e.preventDefault()
      reelRelease()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      holding.current = false
    }
  }, [active])

  // Leaving the page with the line out: reel it in.
  useEffect(
    () => () => {
      clearTimers()
      if (phaseRef.current !== 'idle') reelInLine()
    },
    [reelInLine],
  )

  // ---- Where things are this frame ----
  const lineOut = phase !== 'idle' && target
  let bobber: { x: number; y: number } | null = null
  if (lineOut && target) {
    if (phase === 'casting') {
      // Fly from the rod tip in an arc.
      const startX = ROD_TIP.x - 4
      const startY = ROD_TIP.y
      bobber = {
        x: Math.round(startX + (target.x - startX) * flight),
        y: Math.round(startY + (target.y - startY) * flight - Math.sin(flight * Math.PI) * 34),
      }
    } else {
      bobber = { x: target.x, y: target.y + (phase === 'waiting' && bobDown && !nibble ? 1 : 0) }
    }
  }
  const dipped = nibble || phase === 'bite' || phase === 'fight' || phase === 'landing'
  const fightJitter = phase === 'fight' && fight ? Math.round(Math.sin(performance.now() / 45) * (fight.inZone ? 0.6 : 1.4)) : 0
  const lineEnd = bobber && { x: bobber.x + 4.5 + fightJitter, y: bobber.y + (dipped ? 3 : 0) }

  // Slack line sags while waiting; it's pulled tight once a fish bites.
  let linePath = ''
  if (lineEnd) {
    const taut = phase === 'casting' || phase === 'bite' || phase === 'fight' || phase === 'landing'
    const cx = (ROD_TIP.x + lineEnd.x) / 2
    const cy = taut ? (ROD_TIP.y + lineEnd.y) / 2 : Math.max(ROD_TIP.y, lineEnd.y) + 6
    linePath = `M ${ROD_TIP.x} ${ROD_TIP.y} Q ${cx} ${cy} ${lineEnd.x} ${lineEnd.y}`
  }

  const P = (n: number) => n * s
  const sceneVars = { '--px': `${s}px` } as CSSProperties

  const canCast = phase === 'idle' && !outOfBait
  const shownMessage = phase === 'idle' && outOfBait ? 'OUT OF BAIT: FOCUS OR BUY MORE' : message
  const canReel = phase === 'waiting' || phase === 'bite' || phase === 'fight'

  return (
    <section className="pixel-box overflow-hidden" aria-label="Fishing">
      <div
        ref={boxRef}
        className="relative w-full overflow-hidden select-none"
        style={{ ...sceneVars, aspectRatio: `${SCENE_W} / ${SCENE_H}`, touchAction: phase === 'fight' ? 'none' : undefined }}
        onPointerDown={(e) => {
          if (phaseRef.current === 'bite' || phaseRef.current === 'fight') {
            e.preventDefault()
            reelPress()
          }
        }}
        onPointerUp={reelRelease}
        onPointerLeave={reelRelease}
        onPointerCancel={reelRelease}
      >
        {s > 0 && (
          <>
            <img src={sprite('Fishing_bg.png')} alt="" draggable={false} className="pixelated absolute inset-0 size-full" />

            {/* Splash where the bobber lands */}
            {target && phase !== 'casting' && phase !== 'idle' && (
              <Ripple key={`splash${splash}`} x={P(target.x + 4)} y={P(target.y + 5)} s={s} once />
            )}
            {phase === 'bite' && target && <Ripple x={P(target.x + 4)} y={P(target.y + 6)} s={s} />}

            {/* Fishing line */}
            {linePath && (
              <svg viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
                <path d={linePath} fill="none" stroke="#f4f1e8" strokeOpacity={0.9} strokeWidth={0.5} />
              </svg>
            )}

            {/* Bobber + bite "!" */}
            {bobber && (
              <img
                src={sprite(dipped ? 'BobberDipped.png' : 'Bobber.png')}
                alt=""
                draggable={false}
                className="pixelated absolute"
                style={{ left: P(bobber.x + fightJitter), top: P(bobber.y), width: P(8), height: P(8) }}
              />
            )}
            {phase === 'bite' && bobber && (
              <img
                src={sprite('Bite.png')}
                alt="A fish is biting!"
                draggable={false}
                className="pixelated bite-shake absolute"
                style={{ left: P(bobber.x), top: P(bobber.y - 19), width: P(8), height: P(16) }}
              />
            )}

            {/* LV + name above the cat */}
            {playerName && (
              <div
                className="pointer-events-none absolute flex -translate-x-1/2 items-center whitespace-nowrap"
                style={{ left: P(CAT.x + 32), top: P(CAT.y - 8), gap: P(1.5), fontSize: Math.max(9, P(4.5)) }}
              >
                {level !== null && (
                  <LevelBadge level={level} style={{ padding: `0 ${P(1.2)}px` }} />
                )}
                <span className="rounded-[2px] text-white" style={{ background: 'rgb(30 27 46 / 0.7)', padding: `0 ${P(1.2)}px` }}>
                  {playerName}
                </span>
              </div>
            )}

            {/* The cat on the dock, holding the rod */}
            <div
              className={`absolute ${phase === 'fight' ? 'rod-tug' : ''}`}
              style={{ left: P(CAT.x), top: P(CAT.y), width: P(64), height: P(64) }}
            >
              <CatAvatar body={catBody} equipped={look.cosmetics} effects={look.effects} scale={s} levelUpAt={levelUpAt} />
              <img
                src={spriteUrl(rodSprite)}
                alt=""
                draggable={false}
                className="pixelated absolute max-w-none"
                style={{ left: P(ROD_OFFSET.x), top: P(ROD_OFFSET.y), width: P(64), height: P(64) }}
              />
            </div>

            {/* Reel bar */}
            {(phase === 'fight' || phase === 'landing') && fight && <ReelBar fight={fight} zoneSprite={rodZone(rodId).sprite} s={s} />}

            {/* Status text */}
            {shownMessage && (
              <p
                className="font-pixel absolute inset-x-0 text-center text-white"
                style={{
                  top: P(6),
                  fontSize: Math.max(10, P(7)),
                  textShadow: `${Math.max(1, P(0.6))}px ${Math.max(1, P(0.6))}px 0 #1e1b2e`,
                  paddingRight: phase === 'fight' ? P(34) : undefined,
                }}
                role="status"
              >
                {shownMessage}
              </p>
            )}

            {help && <HowToPlay onClose={() => setHelp(false)} />}
          </>
        )}
      </div>

      {/* Controls: CAST | REEL | ? */}
      <div className="bg-panel-alt border-line grid grid-cols-[1fr_1fr_auto] gap-2 border-t-3 p-2">
        {phase === 'idle' && outOfBait ? (
          // Looks greyed out, but still clickable: it jumps to the bait section.
          <button
            onClick={onOutOfBait}
            className="pixel-btn font-pixel py-3 text-[11px] opacity-60 grayscale"
            title="Focus or buy more worms"
          >
            OUT OF BAIT
          </button>
        ) : (
          <SceneBtn onClick={() => void cast()} disabled={!canCast} accent={canCast}>
            <span className="flex items-center justify-center gap-1.5">
              CAST
              {bait !== null && (
                <span className="flex items-center gap-0.5 text-[10px]" aria-label={`${bait} worms left`}>
                  <WormIcon className="size-4" />
                  {bait}
                </span>
              )}
            </span>
          </SceneBtn>
        )}
        <button
          className={`pixel-btn font-pixel py-3 text-[11px] ${phase === 'bite' || phase === 'fight' ? 'pixel-btn-accent' : ''}`}
          disabled={!canReel}
          onPointerDown={(e) => {
            e.preventDefault()
            reelPress()
          }}
          onPointerUp={reelRelease}
          onPointerLeave={reelRelease}
          onPointerCancel={reelRelease}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.repeat) reelPress()
          }}
          onKeyUp={(e) => e.key === 'Enter' && reelRelease()}
        >
          {phase === 'fight' ? 'HOLD TO REEL' : 'REEL'}
        </button>
        <button
          className="pixel-btn font-pixel w-12 text-sm"
          onClick={() => setHelp((h) => !h)}
          aria-label="How to fish"
          aria-pressed={help}
        >
          ?
        </button>
      </div>
    </section>
  )
}

function ReelBar({ fight, zoneSprite, s }: { fight: FightState; zoneSprite: string; s: number }) {
  const P = (n: number) => n * s
  // Whole sprite pixels keep it crisp; the fish wiggles a little.
  const zoneY = Math.round(fight.zoneY)
  const fishY = Math.round(fight.fishY + Math.sin(performance.now() / 70) * 0.8)
  const fill = Math.round(fight.progress * PROGRESS_CHANNEL.h)
  const hue = Math.round(fight.progress * 120) // red -> yellow -> green

  return (
    <div
      className="pointer-events-none absolute"
      style={{ left: P(BAR.x), top: P(BAR.y), width: P(BAR.w), height: P(BAR.h) }}
      aria-hidden="true"
    >
      <img src={sprite('reel_bar.png')} alt="" draggable={false} className="pixelated absolute inset-0 size-full" />
      {/* Catch zone (sprite from the rod), dimmer while the fish is out of it */}
      <img
        src={sprite(zoneSprite)}
        alt=""
        draggable={false}
        className="pixelated absolute"
        style={{
          left: P(CATCH_CHANNEL.x + (CATCH_CHANNEL.w - CATCH_ZONE_W) / 2),
          top: P(CATCH_CHANNEL.y + zoneY),
          width: P(CATCH_ZONE_W),
          height: P(fight.zone),
          opacity: fight.inZone ? 1 : 0.55,
        }}
      />
      {/* Fish */}
      <img
        src={sprite('fish_icon_in_bar.png')}
        alt=""
        draggable={false}
        className="pixelated absolute"
        style={{ left: P(CATCH_CHANNEL.x), top: P(CATCH_CHANNEL.y + fishY), width: P(FISH_ICON), height: P(FISH_ICON) }}
      />
      {/* Catch progress, filling from the bottom */}
      <div
        className="absolute"
        style={{
          left: P(PROGRESS_CHANNEL.x),
          top: P(PROGRESS_CHANNEL.y + PROGRESS_CHANNEL.h - fill),
          width: P(PROGRESS_CHANNEL.w),
          height: P(fill),
          background: `hsl(${hue} 85% 52%)`,
        }}
      />
    </div>
  )
}

function Ripple({ x, y, s, once = false }: { x: number; y: number; s: number; once?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute rounded-[50%] ${once ? 'ripple-once' : 'ripple'}`}
      style={{ left: x, top: y, width: 14 * s, height: 5 * s, border: `${Math.max(1, s)}px solid rgb(255 255 255 / 0.75)` }}
    />
  )
}

function HowToPlay({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/60 p-3" onPointerDown={(e) => e.stopPropagation()}>
      <div className="pixel-box flex max-w-xs flex-col gap-2 p-3 text-[11px]">
        <h3 className="font-pixel text-xs">HOW TO FISH</h3>
        <ol className="flex list-decimal flex-col gap-1 pl-4">
          <li>Press CAST and wait for a bite.</li>
          <li>
            When the <b>!</b> pops up, press REEL quickly.
          </li>
          <li>Hold REEL to lift the green zone, let go to drop it.</li>
          <li>Keep the fish inside the green zone to fill the bar.</li>
        </ol>
        <p className="text-muted">SPACE works too: cast, hook, and hold to reel.</p>
        <button className="pixel-btn self-end px-3 py-1 text-[10px]" onClick={onClose}>
          GOT IT
        </button>
      </div>
    </div>
  )
}

function SceneBtn({
  children,
  onClick,
  disabled,
  accent,
}: {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  accent?: boolean
}) {
  return (
    <button onClick={onClick} disabled={disabled} className={`pixel-btn font-pixel py-3 text-[11px] ${accent ? 'pixel-btn-accent' : ''}`}>
      {children}
    </button>
  )
}

/** Width of an element, kept up to date. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}
