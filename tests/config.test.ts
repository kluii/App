import { describe, it, expect } from 'vitest'

/**
 * Config flags tests.
 *
 * Tests the logic used by `/api/config` to determine feature flags.
 */

function computeAllowSignup(envValue: string | undefined): boolean {
  return (envValue ?? 'true') !== 'false'
}

function computeGithubEnabled(id: string, secret: string): boolean {
  return Boolean(id && secret)
}

function computeEffectiveSignup(hasUsers: boolean, allowSignup: boolean): boolean {
  return !hasUsers ? true : allowSignup
}

describe('config flags', () => {
  it('allowSignup defaults to true when env is unset', () => {
    expect(computeAllowSignup(undefined)).toBe(true)
  })

  it('allowSignup is false when env is "false"', () => {
    expect(computeAllowSignup('false')).toBe(false)
  })

  it('allowSignup is true when env is "true"', () => {
    expect(computeAllowSignup('true')).toBe(true)
  })

  it('github enabled requires both client id and secret', () => {
    expect(computeGithubEnabled('id', 'secret')).toBe(true)
    expect(computeGithubEnabled('', 'secret')).toBe(false)
    expect(computeGithubEnabled('id', '')).toBe(false)
    expect(computeGithubEnabled('', '')).toBe(false)
  })

  it('first user always allowed to sign up', () => {
    expect(computeEffectiveSignup(false, false)).toBe(true)
  })

  it('signup disabled when users exist and ALLOW_SIGNUP=false', () => {
    expect(computeEffectiveSignup(true, false)).toBe(false)
  })

  it('signup allowed when users exist and ALLOW_SIGNUP=true', () => {
    expect(computeEffectiveSignup(true, true)).toBe(true)
  })
})
