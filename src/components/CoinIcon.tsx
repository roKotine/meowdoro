import { spriteUrl } from './CatAvatar'

/** The MeowCoin sprite (16x16). Default size is 1:1 so pixels stay crisp. */
export function CoinIcon({ className = 'size-4' }: { className?: string }) {
  return (
    <img
      src={spriteUrl('ui/coin.png')}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`pixelated inline-block shrink-0 select-none ${className}`}
    />
  )
}
