/**
 * Username rules. Must match the check in supabase/migrations (profiles table).
 *
 * Supabase accounts need an email under the hood, so each username is mapped
 * to an internal address on the reserved ".invalid" domain (RFC 2606), which
 * can never receive mail. Players never see or type it.
 */

export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,16}$/
export const MIN_PASSWORD_LENGTH = 6

const INTERNAL_EMAIL_DOMAIN = 'users.meowdoro.invalid'

export function validateUsername(name: string): string | null {
  if (name.length < 3) return 'Username must be at least 3 characters.'
  if (name.length > 16) return 'Username can be at most 16 characters.'
  if (!USERNAME_PATTERN.test(name)) return 'Use only letters, numbers and _'
  return null
}

export function validatePassword(pw: string): string | null {
  if (pw.length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
  return null
}

/** Case-insensitive: "MochiCat" and "mochicat" are the same account. */
export function usernameToEmail(name: string): string {
  return `${name.trim().toLowerCase()}@${INTERNAL_EMAIL_DOMAIN}`
}
