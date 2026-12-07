import { BASE_CLOCK, handCells, ringCells, type Cell, type ClockSkin } from '../core/skins'
import { spriteUrl } from './CatAvatar'

const HAND_COLOR = '#16161d'
const OUTLINE = '#16161d'

/**
 * The timer clock: a 64x64 clock sprite with a pixel progress ring, a black
 * hand that sweeps once per session, and a coloured middle ball. Ring and
 * ball colours come from the equipped clock skin.
 */
export function AnalogClock({
  progress,
  skin = BASE_CLOCK,
  className = 'size-32 sm:size-48',
}: {
  progress: number
  skin?: ClockSkin
  /** Size classes - keep to whole multiples of 64px so pixels stay crisp. */
  className?: string
}) {
  const p = Math.min(1, Math.max(0, progress))
  const { x: cx, y: cy } = skin.center

  return (
    <div className={`relative shrink-0 ${className}`} aria-hidden="true">
      <img src={spriteUrl(skin.sprite)} alt="" draggable={false} className="pixelated absolute inset-0 size-full" />
      <svg viewBox="0 0 64 64" className="absolute inset-0 size-full" shapeRendering="crispEdges">
        <Cells cells={ringCells(p, cx, cy)} fill={skin.color} />
        <Cells cells={handCells(p, cx, cy)} fill={HAND_COLOR} />
        {/* Middle ball: 5x5 outline with a 3x3 coloured centre */}
        <rect x={cx - 2} y={cy - 2} width="5" height="5" fill={OUTLINE} />
        <rect x={cx - 1} y={cy - 1} width="3" height="3" fill={skin.color} />
      </svg>
    </div>
  )
}

function Cells({ cells, fill }: { cells: Cell[]; fill: string }) {
  // One path for all cells keeps the DOM small.
  const d = cells.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('')
  return <path d={d} fill={fill} />
}
