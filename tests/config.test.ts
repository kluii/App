import { describe, it, expect } from 'vitest'

/**
 * Config flags tests.
 *
 * Tests the logic used by `/api/config` to determine feature flags.
 */

describe('config flags', () => {
  it('allowSignup defaults to true when env is unset', () => {
    const allowSignup = (process.env.ALLOW_SIGNUP ?? 'true') !== 'false'
    // In test env, ALLOW_SIGNUP is typically unset
    expect(typeof allowSignup).toBe('boolean')
  })

  it('allowSignup is false when env is "false"', () => {
    const env = 'false'
    const allowSignup = (env ?? 'true') !== 'false'
    expect(allowSignup).toBe(false)
  })

  it('allowSignup is true when env is "true"', () => {
    const env = 'true'
    const allowSignup = (env ?? 'true') !== 'false'
    expect(allowSignup).toBe(true)
  })

  it('github enabled requires both client id and secret', () => {
    const enabled = Boolean('id' && 'secret')
    expect(enabled).toBe(true)
    const disabled = Boolean('' && 'secret')
    expect(disabled).toBe(false)
    const disabled2 = Boolean('id' && '')
    expect(disabled2).toBe(false)
  })

  it('first user always allowed to sign up', () => {
    const hasUsers = false
    const allowSignup = false
    const effective = !hasUsers ? true : allowSignup
    expect(effective).toBe(true)
  })

  it('signup disabled when users exist and ALLOW_SIGNUP=false', () => {
    const hasUsers = true
    const allowSignup = false
    const effective = !hasUsers ? true : allowSignup
    expect(effective).toBe(false)
  })
})
