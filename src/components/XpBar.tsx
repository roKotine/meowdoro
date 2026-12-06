/**
 * Pixel-art XP bar built from two 320x80 sprites:
 *  - xp-bar-frame.png: the cat-head frame with an empty track and level box
 *  - xp-bar-fill.png:  the green fill, drawn exactly over the track
 * The fill is revealed left-to-right with clip-path, and the level number
 * is placed in the empty box on the right.
 *
 * Pixel positions below were measured from the sprites. If the art changes,
 * update these numbers.
 */
const SPRITE_W = 320
const SPRITE_H = 80
const TRACK_START_X = 74 // first pixel of the fill
const TRACK_LENGTH = 160 // fill spans x 74-233
const LEVEL_BOX = { x: 243, y: 31, w: 60, h: 21 } // inside of the right-hand box

const pct = (value: number, of: number) => `${(value / of) * 100}%`
const spriteUrl = (name: string) => `${import.meta.env.BASE_URL}sprites/ui/${name}`

interface Props {
  level: number
  /** 0..1 progress towards the next level. */
  progress: number
  label: string
}

export function XpBar({ level, progress, label }: Props) {
  const p = Math.min(1, Math.max(0, progress))
  const fillEndX = TRACK_START_X + TRACK_LENGTH * p
  const hiddenRight = ((SPRITE_W - fillEndX) / SPRITE_W) * 100

  return (
    <div
      className="relative w-full select-none [container-type:inline-size]"
      style={{ aspectRatio: `${SPRITE_W} / ${SPRITE_H}` }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(p * 100)}
    >
      <img src={spriteUrl('xp-bar-frame.png')} alt="" draggable={false} className="pixelated absolute inset-0 size-full" />
      <img
        src={spriteUrl('xp-bar-fill.png')}
        alt=""
        draggable={false}
        className="pixelated absolute inset-0 size-full transition-[clip-path] duration-500"
        style={{ clipPath: `inset(0 ${hiddenRight}% 0 0)` }}
      />
      <div
        className="font-pixel absolute flex items-center justify-center leading-none"
        style={{
          left: pct(LEVEL_BOX.x, SPRITE_W),
          top: pct(LEVEL_BOX.y, SPRITE_H),
          width: pct(LEVEL_BOX.w, SPRITE_W),
          height: pct(LEVEL_BOX.h, SPRITE_H),
          fontSize: '4.4cqw', // scales with the bar; "100" still fits the box
          color: '#7dff3c',
          textShadow: '0.3cqw 0.3cqw 0 #12210c',
        }}
        aria-hidden="true"
      >
        {level}
      </div>
    </div>
  )
}
