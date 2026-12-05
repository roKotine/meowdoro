import { describe, expect, it } from 'vitest'
import { usernameToEmail, validatePassword, validateUsername } from './username'

describe('validateUsername', () => {
  it('accepts letters, numbers and underscores (3-16 chars)', () => {
    expect(validateUsername('MochiCat')).toBeNull()
    expect(validateUsername('neko_99')).toBeNull()
  })

  it('rejects bad usernames', () => {
    expect(validateUsername('ab')).not.toBeNull()
    expect(validateUsername('a'.repeat(17))).not.toBeNull()
    expect(validateUsername('has space')).not.toBeNull()
    expect(validateUsername('emoji🐱')).not.toBeNull()
  })
})

describe('validatePassword', () => {
  it('requires at least 6 characters', () => {
    expect(validatePassword('12345')).not.toBeNull()
    expect(validatePassword('123456')).toBeNull()
  })
})

describe('usernameToEmail', () => {
  it('is case-insensitive', () => {
    expect(usernameToEmail('MochiCat')).toBe(usernameToEmail('mochicat'))
  })
})
