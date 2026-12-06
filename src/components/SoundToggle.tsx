import { useState } from 'react'
import { isMuted, setMuted } from '../lib/sound'

export function SoundToggle() {
  const [muted, setState] = useState(isMuted)
  function toggle() {
    setMuted(!muted)
    setState(!muted)
  }
  return (
    <button
      onClick={toggle}
      className="pixel-btn flex items-center gap-1.5 px-3 py-1.5 text-xs"
      aria-pressed={!muted}
      aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
      title={muted ? 'Sound off' : 'Sound on'}
    >
      <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
      {muted ? 'MUTED' : 'SOUND'}
    </button>
  )
}
