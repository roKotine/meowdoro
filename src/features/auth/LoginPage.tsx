import { useState, type FormEvent } from 'react'
import { CatAvatar } from '../../components/CatAvatar'
import { login, register } from './useAuth'

type Mode = 'login' | 'register'

export function LoginPage() {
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

  const input =
    'w-full rounded-lg border-2 border-amber-900 bg-white px-3 py-2 text-amber-950 outline-none focus:bg-amber-50'

  return (
    <main className="safe-area flex min-h-dvh flex-col items-center justify-center gap-4 bg-gradient-to-b from-sky-200 to-amber-100 px-4">
      <h1 className="text-4xl font-black tracking-tight text-amber-950 drop-shadow-[2px_2px_0_white]">MeowDoro</h1>
      <CatAvatar scale={2} />

      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm rounded-2xl border-4 border-amber-900/80 bg-amber-50 p-5 shadow-[6px_6px_0_rgba(120,53,15,0.6)]"
      >
        <div className="mb-4 grid grid-cols-2 gap-2">
          {(['login', 'register'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => switchMode(m)}
              className={`rounded-lg py-1 font-bold capitalize ${
                mode === m ? 'bg-amber-700 text-amber-50' : 'bg-amber-200 text-amber-900 hover:bg-amber-300'
              }`}
            >
              {m === 'login' ? 'Login' : 'Register'}
            </button>
          ))}
        </div>

        <label className="mb-1 block text-sm font-bold text-amber-950" htmlFor="username">
          Username
        </label>
        <input
          id="username"
          className={input}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          maxLength={16}
          required
        />
        {mode === 'register' && (
          <p className="mt-1 text-xs text-amber-900/70">3-16 characters: letters, numbers and _</p>
        )}

        <label className="mt-3 mb-1 block text-sm font-bold text-amber-950" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          type="password"
          className={input}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          required
        />

        {mode === 'register' && (
          <>
            <label className="mt-3 mb-1 block text-sm font-bold text-amber-950" htmlFor="confirm">
              Confirm password
            </label>
            <input
              id="confirm"
              type="password"
              className={input}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              required
            />
          </>
        )}

        <p className="mt-3 min-h-5 text-sm text-red-700" role="alert">
          {error}
        </p>

        <button
          type="submit"
          disabled={busy}
          className="mt-1 w-full rounded-xl bg-amber-700 py-2 font-bold text-amber-50 shadow-[3px_3px_0_rgba(69,26,3,0.7)] hover:bg-amber-800 disabled:opacity-60"
        >
          {busy ? 'Please wait...' : mode === 'login' ? 'Login' : 'Create account'}
        </button>
      </form>
    </main>
  )
}
