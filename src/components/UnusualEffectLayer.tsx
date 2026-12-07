import type { CSSProperties } from 'react'
import type { UnusualEffect } from '../lib/api'

/**
 * Animated Unusual particles drawn around a cat or item icon.
 * Pure CSS animations (see index.css), so they're cheap to run.
 *  - flaming:     pixel flames rising off the top of the cat
 *  - shadow_ball: dark purple orbs circling the head
 *
 * Draw it twice: part="back" before the cat layers and part="front" after.
 * The orbit's far half then passes behind the cat and hat, the near half in front.
 */
export function UnusualEffectLayer({
  effect,
  size,
  part,
}: {
  effect: UnusualEffect
  size: number
  part: 'back' | 'front'
}) {
  if (effect === 'flaming' && part === 'back') return null
  const vars = { '--fx-size': `${size}px` } as CSSProperties
  return (
    <div className="pointer-events-none absolute inset-0" style={vars} aria-hidden="true">
      {effect === 'flaming' ? <Flames /> : <ShadowBalls part={part} />}
    </div>
  )
}

// The orbit's top half is its far side (behind), bottom half the near side.
// Negative insets keep the orbs' glow from being cut at the outer edges.
const ORBIT_CLIP = {
  back: 'inset(calc(var(--fx-size) * -1) -50% 0 -50%)',
  front: 'inset(0 -50% calc(var(--fx-size) * -1) -50%)',
}

const FLAMES = [
  { x: 30, y: 22, s: 4, d: 0.0, c: '#ff6b00' },
  { x: 38, y: 16, s: 5, d: 0.35, c: '#ffb000' },
  { x: 46, y: 12, s: 4, d: 0.7, c: '#ff3d00' },
  { x: 54, y: 14, s: 5, d: 0.15, c: '#ffd23f' },
  { x: 62, y: 18, s: 4, d: 0.55, c: '#ff6b00' },
  { x: 70, y: 24, s: 4, d: 0.9, c: '#ffb000' },
  { x: 42, y: 20, s: 3, d: 1.1, c: '#fff1a8' },
  { x: 58, y: 22, s: 3, d: 0.25, c: '#ff3d00' },
  { x: 34, y: 30, s: 3, d: 0.8, c: '#ffd23f' },
  { x: 66, y: 30, s: 3, d: 1.25, c: '#ff6b00' },
]

function Flames() {
  return (
    <>
      {FLAMES.map((f, i) => (
        <span
          key={i}
          className="fx-flame absolute"
          style={{
            left: `${f.x}%`,
            top: `${f.y}%`,
            width: `calc(var(--fx-size) * ${f.s / 64})`,
            height: `calc(var(--fx-size) * ${f.s / 64})`,
            background: f.c,
            boxShadow: `0 0 calc(var(--fx-size) * 0.06) ${f.c}`,
            animationDelay: `${f.d}s`,
          }}
        />
      ))}
    </>
  )
}

// Orbit centre (% of the sprite) and 3 orbs spaced a third of a lap apart.
const ORBIT_TOP = '18%'
const LAP_S = 2.4

function ShadowBalls({ part }: { part: 'back' | 'front' }) {
  return (
    // Zero-height box on the orbit's centre line; the clip keeps one half.
    <div
      className="absolute inset-x-0 h-0"
      style={{ top: ORBIT_TOP, clipPath: ORBIT_CLIP[part] }}
    >
      {[0, 1, 2].map((i) => {
        const delay = (-i * LAP_S) / 3
        return (
          <span key={i} className="fx-orb-x absolute top-0 left-1/2" style={{ animationDelay: `${delay}s` }}>
            {/* y runs a quarter lap ahead of x, turning the swing into an oval */}
            <span className="fx-orb-y block" style={{ animationDelay: `${delay - LAP_S / 4}s` }}>
              <span className="fx-orb block" />
            </span>
          </span>
        )
      })}
    </div>
  )
}
