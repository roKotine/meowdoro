import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'
import { api } from '../../lib/api'
import { usernameToEmail, validatePassword, validateUsername } from './username'

/** Tracks whether a player is logged in. Sessions persist across reloads. */
export function useAuth() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  return { session, loading }
}

export async function register(username: string, password: string): Promise<void> {
  const name = username.trim()
  const problem = validateUsername(name) ?? validatePassword(password)
  if (problem) throw new Error(problem)

  if (!(await api.isUsernameAvailable(name))) {
    throw new Error(`"${name}" is already taken.`)
  }

  const { data, error } = await supabase.auth.signUp({
    email: usernameToEmail(name),
    password,
    options: { data: { username: name } },
  })
  if (error) {
    if (/already registered|database error/i.test(error.message)) throw new Error(`"${name}" is already taken.`)
    throw new Error(error.message)
  }
  if (!data.session) {
    // Happens if "Confirm email" is still switched on in Supabase.
    throw new Error('Account created, but sign-in is blocked: turn OFF "Confirm email" in Supabase.')
  }
}

export async function login(username: string, password: string): Promise<void> {
  const name = username.trim()
  if (!name || !password) throw new Error('Enter your username and password.')
  const { error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(name), password })
  if (error) {
    if (/invalid login credentials/i.test(error.message)) throw new Error('Wrong username or password.')
    throw new Error(error.message)
  }
}

export async function logout(): Promise<void> {
  await supabase.auth.signOut()
}
