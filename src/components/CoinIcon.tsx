/** Little gold MeowCoin dot. */
export function CoinIcon({ className = 'size-3' }: { className?: string }) {
  return (
    <span
      className={`bg-coin border-line inline-block shrink-0 rounded-full border-2 ${className}`}
      aria-hidden="true"
    />
  )
}
