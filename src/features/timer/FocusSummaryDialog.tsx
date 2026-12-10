import { useEffect, useRef, type ReactNode } from 'react'
import { CoinIcon } from '../../components/CoinIcon'
import { SessionBalls } from '../../components/SessionBalls'
import { WormIcon } from '../../components/WormIcon'
import { sessionMultiplier, type FocusSummary } from '../../core/rewards'

const formatMinutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}H ${m % 60}M` : `${m} MIN`)

/** Shown when a focus cycle ends: breakdown of the reward + CLAIM. */
export function FocusSummaryDialog({
  summary,
  onClaim,
  busy,
}: {
  summary: FocusSummary
  onClaim: () => void
  busy: boolean
}) {
  const claimRef = useRef<HTMLButtonElement>(null)
  useEffect(() => claimRef.current?.focus(), [])
  const mult = sessionMultiplier(summary.sessions_completed)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-summary-title"
    >
      <div className="pixel-box flex w-full max-w-sm flex-col gap-4 p-5">
        <h2 id="focus-summary-title" className="font-pixel border-line border-b-3 pb-3 text-center text-base">
          FOCUS SUMMARY
        </h2>

        <SessionBalls completed={summary.sessions_completed} current={null} />

        <dl className="pixel-inset flex flex-col gap-2 p-3 text-xs">
          <Row label="TIME FOCUSED">{formatMinutes(summary.minutes)}</Row>
          <Row label="MEOWCOINS EARNED" coins={summary.coins} />
          <Row label="BONUS MEOWCOINS" coins={summary.bonus} />
          <Row label={mult > 1 ? `SESSION BONUS (x${mult})` : 'SESSION BONUS'}>
            {summary.session_bonus > 0 ? <Coins n={summary.session_bonus} /> : <span className="text-muted">-</span>}
          </Row>
          <div className="border-line mt-1 border-t-3 pt-2">
            <Row label="TOTAL MEOWCOINS" coins={summary.total} big />
          </div>
          <div className="text-muted text-right text-[10px]">+{summary.xp} XP</div>
          <div className="border-line mt-1 border-t-3 pt-2">
            <Row label={mult > 1 ? `WIGGLY WORMS (x${mult})` : 'WIGGLY WORMS'}>
              <WormIcon />
              <span>{(summary.worms ?? 0).toLocaleString()}</span>
            </Row>
          </div>
        </dl>

        <button
          ref={claimRef}
          onClick={onClaim}
          disabled={busy}
          className="pixel-btn pixel-btn-accent font-pixel py-3 text-sm"
        >
          CLAIM
        </button>
      </div>
    </div>
  )
}

function Row({
  label,
  coins,
  big = false,
  children,
}: {
  label: string
  coins?: number
  big?: boolean
  children?: ReactNode
}) {
  return (
    <div className={`flex items-center justify-between gap-3 ${big ? 'text-sm font-bold' : ''}`}>
      <dt>{label}</dt>
      <dd className="flex items-center gap-1.5 font-bold">{coins !== undefined ? <Coins n={coins} /> : children}</dd>
    </div>
  )
}

function Coins({ n }: { n: number }) {
  return (
    <>
      <CoinIcon />
      <span>{n.toLocaleString()}</span>
    </>
  )
}
