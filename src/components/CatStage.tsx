import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { spriteUrl } from './CatAvatar'

/** Backgrounds are 128x80; the 64x64 cat sits at x 32, y 8 on them. */
const BG_W = 128
const BG_H = 80
const CAT_X = 32
const CAT_Y = 8

interface Props {
  /** Background sprite (path under public/sprites), or null for the plain stage. */
  background: string | null
  /** Draws the cat at the given scale (1 = 64px). */
  children: (scale: number) => ReactNode
  /** Extra things on top (buttons, messages). */
  overlay?: ReactNode
  className?: string
  label?: string
}

/**
 * The box the cat stands in, with the player's background behind it.
 * The background covers the box (a little may be cropped on odd shapes) and
 * the cat is scaled to match it, so the cat always stands where the
 * background art expects it. The size of the box comes from className.
 */
export function CatStage({ background, children, overlay, className = '', label }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const s = Math.max(box.w / BG_W, box.h / BG_H)
  const bgLeft = (box.w - BG_W * s) / 2
  const bgTop = (box.h - BG_H * s) / 2

  return (
    <div ref={ref} className={`cat-stage relative overflow-hidden ${className}`} aria-label={label}>
      {box.w > 0 && (
        <>
          {background && (
            <img
              src={spriteUrl(background)}
              alt=""
              draggable={false}
              className="pixelated pointer-events-none absolute max-w-none select-none"
              style={{ left: bgLeft, top: bgTop, width: BG_W * s, height: BG_H * s }}
            />
          )}
          <div className="absolute" style={{ left: box.w / 2 - (CAT_X * s), top: bgTop + CAT_Y * s }}>
            {children(s)}
          </div>
        </>
      )}
      {overlay}
    </div>
  )
}
