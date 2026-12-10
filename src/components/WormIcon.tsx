import { spriteUrl } from './CatAvatar'

/** Wiggly Worm (fishing bait) sprite, 16x16. */
export function WormIcon({ className = 'size-4' }: { className?: string }) {
  return (
    <img
      src={spriteUrl('fishing/Wiggly_Worm.png')}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`pixelated inline-block shrink-0 select-none ${className}`}
    />
  )
}
