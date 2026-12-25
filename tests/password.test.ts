import { describe, it, expect } from 'vitest'
import {
  validatePassword,
  assertPassword,
  MIN_PASSWORD_LENGTH,
} from '~/lib/password'

describe('password policy', () => {
  it('rejects empty password', () => {
    const result = validatePassword('')
    expect(result.valid).toBe(false)
  })

  it('rejects short password', () => {
    const result = validatePassword('Short1!')
    expect(result.valid).toBe(false)
    const minRule = result.rules.find((r) => r.id === 'minLength')
    expect(minRule?.passed).toBe(false)
  })

  it('rejects password without uppercase', () => {
    const result = validatePassword('alllowercase1!')
    expect(result.valid).toBe(false)
    const rule = result.rules.find((r) => r.id === 'uppercase')
    expect(rule?.passed).toBe(false)
  })

  it('rejects password without lowercase', () => {
    const result = validatePassword('ALLUPPERCASE1!')
    expect(result.valid).toBe(false)
    const rule = result.rules.find((r) => r.id === 'lowercase')
    expect(rule?.passed).toBe(false)
  })

  it('rejects password without digit', () => {
    const result = validatePassword('NoDigitsHere!')
    expect(result.valid).toBe(false)
    const rule = result.rules.find((r) => r.id === 'digit')
    expect(rule?.passed).toBe(false)
  })

  it('rejects password without symbol', () => {
    const result = validatePassword('NoSymbolsHere1')
    expect(result.valid).toBe(false)
    const rule = result.rules.find((r) => r.id === 'symbol')
    expect(rule?.passed).toBe(false)
  })

  it('accepts a strong password', () => {
    const result = validatePassword('Str0ng!Passw0rd')
    expect(result.valid).toBe(true)
    expect(result.rules.every((r) => r.passed)).toBe(true)
  })

  it('assertPassword throws on weak password', () => {
    expect(() => assertPassword('weak')).toThrow()
  })

  it('assertPassword passes on strong password', () => {
    expect(() => assertPassword('Str0ng!Passw0rd')).not.toThrow()
  })

  it('has French rule labels', () => {
    const result = validatePassword('test')
    const labels = result.rules.map((r) => r.label)
    expect(labels).toContain('Au moins 10 caractères')
    expect(labels).toContain('Au moins 1 majuscule')
    expect(labels).toContain('Au moins 1 minuscule')
    expect(labels).toContain('Au moins 1 chiffre')
    expect(labels).toContain('Au moins 1 symbole')
  })

  it('exposes MIN_PASSWORD_LENGTH', () => {
    expect(MIN_PASSWORD_LENGTH).toBe(10)
  })
})
