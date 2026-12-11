import type { CSSProperties } from 'react'
import { levelColor, levelTextColor } from '../core/progression'

/** "LV.7" chip coloured by the player's level band. */
export function LevelBadge({ level, className = '', style }: { level: number; className?: string; style?: CSSProperties }) {
  const fg = levelTextColor(level)
  return (
    <span
      className={`font-pixel shrink-0 rounded-[2px] ${className}`}
      style={{
        background: levelColor(level),
        color: fg,
        textShadow: fg === '#ffffff' ? '1px 1px 0 #1e1b2e' : 'none',
        ...style,
      }}
    >
      LV.{level}
    </span>
  )
}
