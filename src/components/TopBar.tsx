import type { Theme } from '../features/theme/useTheme'
import { ThemeToggle } from './ThemeToggle'

interface Props {
  theme: Theme
  onToggleTheme: () => void
  onLogout: () => void
}

/**
 * Top navigation bar. Only HOME exists for now; Shop, Market, Trading,
 * Guild, Friends and Fishing tabs get added here in their own milestones.
 */
export function TopBar({ theme, onToggleTheme, onLogout }: Props) {
  return (
    <header className="pixel-box flex flex-wrap items-center gap-2 p-2">
      <nav aria-label="Main" className="flex items-center gap-1.5">
        <button aria-current="page" className="pixel-btn pixel-btn-accent flex items-center gap-2 px-3 py-1.5 text-xs">
          <HomeIcon />
          HOME
        </button>
      </nav>

      <span className="font-pixel mx-auto hidden text-xs tracking-wider sm:block">MEOWDORO</span>

      <div className="ml-auto flex items-center gap-1.5 sm:ml-0">
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        <button onClick={onLogout} className="pixel-btn px-3 py-1.5 text-xs">
          LOG OUT
        </button>
      </div>
    </header>
  )
}

function HomeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M8 1L1 7h2v7h4v-4h2v4h4V7h2L8 1z" />
    </svg>
  )
}
