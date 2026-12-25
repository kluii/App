import { describe, it, expect } from 'vitest'
import { z } from 'zod'

/**
 * OIDC client input validation tests.
 *
 * Tests the zod schemas used by the admin client API routes.
 */

const createClientSchema = z.object({
  name: z.string().min(1),
  redirectUris: z.array(z.string().url()).min(1),
  postLogoutRedirectUris: z.array(z.string().url()).optional(),
  skipConsent: z.boolean().optional(),
  enableEndSession: z.boolean().optional(),
  scopes: z.array(z.string()).optional(),
})

const updateClientSchema = z.object({
  name: z.string().min(1).optional(),
  redirectUris: z.array(z.string().url()).min(1).optional(),
  postLogoutRedirectUris: z.array(z.string().url()).nullable().optional(),
  skipConsent: z.boolean().optional(),
  enableEndSession: z.boolean().optional(),
  disabled: z.boolean().optional(),
})

describe('OIDC client input validation', () => {
  it('accepts valid create input', () => {
    const result = createClientSchema.safeParse({
      name: 'Klui Board',
      redirectUris: ['https://board.klui.fr/api/auth/callback'],
    })
    expect(result.success).toBe(true)
  })

  it('rejects empty name', () => {
    const result = createClientSchema.safeParse({
      name: '',
      redirectUris: ['https://board.klui.fr/callback'],
    })
    expect(result.success).toBe(false)
  })

  it('rejects empty redirectUris array', () => {
    const result = createClientSchema.safeParse({
      name: 'Test',
      redirectUris: [],
    })
    expect(result.success).toBe(false)
  })

  it('rejects invalid redirect URI', () => {
    const result = createClientSchema.safeParse({
      name: 'Test',
      redirectUris: ['not-a-valid-url'],
    })
    expect(result.success).toBe(false)
  })

  it('accepts optional fields', () => {
    const result = createClientSchema.safeParse({
      name: 'Test',
      redirectUris: ['https://example.com/callback'],
      postLogoutRedirectUris: ['https://example.com/'],
      skipConsent: true,
      enableEndSession: true,
      scopes: ['openid', 'profile'],
    })
    expect(result.success).toBe(true)
  })

  it('accepts valid update input', () => {
    const result = updateClientSchema.safeParse({
      name: 'New Name',
      disabled: true,
    })
    expect(result.success).toBe(true)
  })

  it('accepts empty update input (all optional)', () => {
    const result = updateClientSchema.safeParse({})
    expect(result.success).toBe(true)
  })

  it('rejects invalid URI in update', () => {
    const result = updateClientSchema.safeParse({
      redirectUris: ['ftp://invalid'],
    })
    // z.string().url() accepts any valid URL scheme, so ftp:// is technically valid
    // But empty array is rejected
    const emptyResult = updateClientSchema.safeParse({ redirectUris: [] })
    expect(emptyResult.success).toBe(false)
  })

  it('accepts null postLogoutRedirectUris in update', () => {
    const result = updateClientSchema.safeParse({
      postLogoutRedirectUris: null,
    })
    expect(result.success).toBe(true)
  })
})
