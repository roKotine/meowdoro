import { useState, type FormEvent } from 'react'
import { CatAvatar } from '../../components/CatAvatar'
import { ThemeToggle } from '../../components/ThemeToggle'
import type { Theme } from '../theme/useTheme'
import { login, register } from './useAuth'

type Mode = 'login' | 'register'

interface Props {
  theme: Theme
  onToggleTheme: () => void
}

export function LoginPage({ theme, onToggleTheme }: Props) {
  const [mode, setMode] = useState<Mode>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (mode === 'register' && password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setBusy(true)
    try {
      if (mode === 'register') await register(username, password)
      else await login(username, password)
      // On success, useAuth sees the new session and shows the app.
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  function switchMode(m: Mode) {
    setMode(m)
    setError(null)
  }

  return (
    <div className="safe-area relative flex min-h-dvh flex-col items-center justify-center px-4">
      <div className="absolute top-4 right-4">
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      <form onSubmit={onSubmit} className="pixel-box w-full max-w-sm p-5 sm:p-6">
        <div className="mb-4 text-center">
          <span className="bg-accent text-on-accent border-line font-pixel inline-block border-2 px-2 py-1 text-[9px]">
            FOCUS WITH CATS
          </span>
          <h1 className="font-pixel mt-3 text-xl sm:text-2xl">MEOWDORO</h1>
        </div>

        <div className="mb-4 flex justify-center">
          <div className="cat-stage pixel-inset p-2">
            <CatAvatar scale={2} />
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2" role="group" aria-label="Login or register">
          {(['login', 'register'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => switchMode(m)}
              aria-pressed={mode === m}
              className={`pixel-btn py-1.5 text-xs ${mode === m ? 'pixel-btn-accent' : ''}`}
            >
              {m === 'login' ? 'LOGIN' : 'REGISTER'}
            </button>
          ))}
        </div>

        <label className="mb-1 block text-xs font-bold" htmlFor="username">
          USERNAME
        </label>
        <input
          id="username"
          className="pixel-input text-sm"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          maxLength={16}
          required
        />
        {mode === 'register' && (
          <p className="text-muted mt-1 text-[10px]">3-16 CHARACTERS: LETTERS, NUMBERS AND _</p>
        )}

        <label className="mt-3 mb-1 block text-xs font-bold" htmlFor="password">
          PASSWORD
        </label>
        <input
          id="password"
          type="password"
          className="pixel-input text-sm"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          required
        />

        {mode === 'register' && (
          <>
            <label className="mt-3 mb-1 block text-xs font-bold" htmlFor="confirm">
              CONFIRM PASSWORD
            </label>
            <input
              id="confirm"
              type="password"
              className="pixel-input text-sm"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              required
            />
          </>
        )}

        <p className="text-danger mt-3 min-h-5 text-xs" role="alert">
          {error}
        </p>

        <button
          type="submit"
          disabled={busy}
          className="pixel-btn pixel-btn-accent font-pixel mt-1 w-full py-3 text-[11px]"
        >
          {busy ? 'PLEASE WAIT...' : mode === 'login' ? 'LOGIN' : 'CREATE ACCOUNT'}
        </button>
      </form>

      <p className="text-muted mt-4 text-center text-[10px]">
        FONTS: BOLDPIXELS BY YUKIPIXELS (CC BY-SA 4.0) · CHIBI MONO BY SPICYGAME STUDIOS (CC0)
      </p>
    </div>
  )
}
