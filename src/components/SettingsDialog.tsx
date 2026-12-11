import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Theme } from '../features/theme/useTheme'
import { isMuted, setMuted } from '../lib/sound'
import { spriteUrl } from './CatAvatar'

const Icon = ({ name, className = 'size-8' }: { name: string; className?: string }) => (
  <img src={spriteUrl(`ui/${name}.png`)} alt="" aria-hidden="true" draggable={false} className={`pixelated shrink-0 ${className}`} />
)

/** Square settings button (Option.png) for the top bar; opens SETTINGS. */
export function SettingsButton({ theme, onToggleTheme }: { theme: Theme; onToggleTheme: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="pixel-btn flex size-9 items-center justify-center p-0"
        aria-label="Settings"
        title="Settings"
        aria-haspopup="dialog"
      >
        <Icon name="Option" className="size-6" />
      </button>
      {open && <SettingsDialog theme={theme} onToggleTheme={onToggleTheme} onClose={() => setOpen(false)} />}
    </>
  )
}

/** Sound on/off, day/night, and the credits. */
function SettingsDialog({ theme, onToggleTheme, onClose }: { theme: Theme; onToggleTheme: () => void; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => closeRef.current?.focus(), [])
  const [muted, setMutedState] = useState(isMuted)
  const dark = theme === 'dark'

  function toggleSound() {
    setMuted(!muted)
    setMutedState(!muted)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="pixel-box flex max-h-[90dvh] w-full max-w-sm flex-col gap-4 overflow-y-auto p-5">
        <div className="border-line flex items-center justify-between border-b-3 pb-3">
          <h2 id="settings-title" className="font-pixel flex items-center gap-2 text-base">
            <Icon name="Option" className="size-6" /> SETTINGS
          </h2>
          <button ref={closeRef} onClick={onClose} className="pixel-btn px-3 py-1 text-[11px]" aria-label="Close settings">
            X
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <SettingTile
            label="SOUND"
            value={muted ? 'MUTED' : 'ON'}
            pressed={!muted}
            onClick={toggleSound}
            ariaLabel={muted ? 'Turn sound on' : 'Turn sound off'}
          >
            <Icon name={muted ? 'SpeakerMute' : 'SpeakerOn'} />
          </SettingTile>
          <SettingTile
            label="THEME"
            value={dark ? 'NIGHT' : 'DAY'}
            pressed={dark}
            onClick={onToggleTheme}
            ariaLabel={dark ? 'Switch to day mode' : 'Switch to night mode'}
          >
            <Icon name={dark ? 'Sleep' : 'Sun'} />
          </SettingTile>
        </div>

        <section aria-labelledby="credits-title" className="pixel-inset flex flex-col gap-2 p-3 text-[10px] leading-relaxed">
          <h3 id="credits-title" className="font-pixel text-xs">
            CREDITS
          </h3>
          <Credit title="FONTS">
            BOLDPIXELS BY YUKIPIXELS (<Link href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</Link>)
            <br />
            QUEST SQUARE BY SPICYGAME STUDIOS (CC0)
          </Credit>
          <Credit title="LOFI MUSIC">
            AVANTI, AVENTURE, LUKREMBO, MASSOBEATS AND MOAVII
            <br />
            SOURCE: <Link href="https://freetouse.com/music">FREETOUSE.COM/MUSIC</Link>
          </Credit>
          <Credit title="ICONS">
            ICONS ESSENTIAL BY <Link href="https://crusenho.itch.io">CRUSENHO</Link> (
            <Link href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Link>)
          </Credit>
        </section>
      </div>
    </div>
  )
}

function SettingTile({
  label,
  value,
  pressed,
  onClick,
  ariaLabel,
  children,
}: {
  label: string
  value: string
  pressed: boolean
  onClick: () => void
  ariaLabel: string
  children: ReactNode
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={pressed}
      aria-label={ariaLabel}
      className="pixel-btn flex flex-col items-center gap-1.5 py-3"
    >
      <span className="text-muted text-[9px]">{label}</span>
      {/* Light square so the purple icons show up in night mode too */}
      <span className="border-line flex size-11 items-center justify-center rounded-[3px] border-2 bg-[#f7efdd]">{children}</span>
      <span className="font-pixel text-[11px]">{value}</span>
    </button>
  )
}

function Credit({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-muted text-[9px]">{title}</div>
      <div className="font-bold">{children}</div>
    </div>
  )
}

function Link({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
      {children}
    </a>
  )
}
