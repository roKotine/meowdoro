/**
 * TEMPORARY local save (browser localStorage).
 *
 * This lets the app work before the backend exists. It will be replaced by
 * Supabase, where the server calculates and stores coins/XP so players can't
 * edit their own balance. Anything saved here is NOT trusted.
 */

const PREFIX = 'meowdoro:'

export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback
  } catch {
    return fallback
  }
}

export function saveJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // storage full or blocked; ignore for now
  }
}
