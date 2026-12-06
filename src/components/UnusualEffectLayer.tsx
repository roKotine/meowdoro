import type { CSSProperties } from 'react'
import type { UnusualEffect } from '../lib/api'

/**
 * Animated Unusual particles drawn around a cat or item icon.
 * Pure CSS animations (see index.css), so they're cheap to run.
 *  - flaming:     pixel flames rising off the top of the cat
 *  - shadow_ball: dark purple orbs circling the cat
 */
export function UnusualEffectLayer({ effect, size }: { effect: UnusualEffect; size: number }) {
  const vars = { '--fx-size': `${size}px` } as CSSProperties
  return (
    <div className="pointer-events-none absolute inset-0" style={vars} aria-hidden="true">
      {effect === 'flaming' ? <Flames /> : <ShadowBalls />}
    </div>
  )
}

// Fixed "random" layout so every render looks the same (no flicker).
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

function ShadowBalls() {
  return (
    // Outer squashes the orbit into an ellipse around the head; inner spins.
    <div className="absolute inset-x-0 top-[8%] h-[50%] scale-y-[0.45]">
      <div className="fx-orbit absolute inset-0">
        {[0, 120, 240].map((deg) => (
          <span
            key={deg}
            className="fx-orb absolute top-1/2 left-1/2"
            style={{ transform: `rotate(${deg}deg) translateX(calc(var(--fx-size) * 0.42))` }}
          />
        ))}
      </div>
    </div>
  )
}
