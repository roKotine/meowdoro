/**
 * Pixel-style clock face. The orange ring fills up as the session progresses
 * and the hand sweeps once around per session.
 */
export function AnalogClock({ progress }: { progress: number }) {
  const p = Math.min(1, Math.max(0, progress))
  const r = 30
  const circumference = 2 * Math.PI * r
  const angle = p * 360

  return (
    <svg viewBox="0 0 100 100" className="size-28 shrink-0 sm:size-32" aria-hidden="true">
      {/* face */}
      <circle cx="50" cy="50" r="44" fill="var(--btn)" stroke="var(--line)" strokeWidth="6" />
      {/* hour ticks */}
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2
        return (
          <rect
            key={i}
            x={50 + Math.sin(a) * 36 - 2}
            y={50 - Math.cos(a) * 36 - 2}
            width="4"
            height="4"
            fill="var(--ink)"
            shapeRendering="crispEdges"
          />
        )
      })}
      {/* progress ring */}
      <circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="7"
        strokeDasharray={`${p * circumference} ${circumference}`}
        transform="rotate(-90 50 50)"
      />
      {/* hand */}
      <rect x="48" y="22" width="4" height="30" fill="var(--ink)" transform={`rotate(${angle} 50 50)`} />
      <rect x="45" y="45" width="10" height="10" fill="var(--accent)" stroke="var(--line)" strokeWidth="2" />
    </svg>
  )
}
