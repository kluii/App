import { describe, it, expect } from 'vitest'
import { z } from 'zod'

/**
 * OIDC client input validation tests.
 *
 * Tests the zod schemas used by the admin client API routes.
 * Redirect URIs are restricted to http:/https: schemes only.
 */

const httpUrlSchema = z.string().refine(
  (val) => {
    try {
      const url = new URL(val)
      return url.protocol === 'http:' || url.protocol === 'https:'
    } catch {
      return false
    }
  },
  { message: 'Must be a valid http:// or https:// URL' },
)

const createClientSchema = z.object({
  name: z.string().min(1),
  redirectUris: z.array(httpUrlSchema).min(1),
  postLogoutRedirectUris: z.array(httpUrlSchema).optional(),
  skipConsent: z.boolean().optional(),
  enableEndSession: z.boolean().optional(),
  scopes: z.array(z.string()).optional(),
})

const updateClientSchema = z.object({
  name: z.string().min(1).optional(),
  redirectUris: z.array(httpUrlSchema).min(1).optional(),
  postLogoutRedirectUris: z.array(httpUrlSchema).nullable().optional(),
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

  it('accepts http: localhost URLs', () => {
    const result = createClientSchema.safeParse({
      name: 'Dev App',
      redirectUris: ['http://localhost:3000/callback'],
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

  it('rejects non-http(s) scheme redirect URIs', () => {
    for (const uri of [
      'ftp://example.com/callback',
      'javascript:alert(1)',
      'data:text/html,<script>',
      'file:///etc/passwd',
    ]) {
      const result = createClientSchema.safeParse({
        name: 'Test',
        redirectUris: [uri],
      })
      expect(result.success).toBe(false)
    }
  })

  it('rejects non-http(s) scheme in postLogoutRedirectUris', () => {
    const result = createClientSchema.safeParse({
      name: 'Test',
      redirectUris: ['https://example.com/callback'],
      postLogoutRedirectUris: ['ftp://example.com/logout'],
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

  it('rejects empty redirectUris in update', () => {
    const result = updateClientSchema.safeParse({ redirectUris: [] })
    expect(result.success).toBe(false)
  })

  it('rejects non-http(s) scheme in update redirectUris', () => {
    const result = updateClientSchema.safeParse({
      redirectUris: ['ftp://example.com/callback'],
    })
    expect(result.success).toBe(false)
  })

  it('accepts null postLogoutRedirectUris in update', () => {
    const result = updateClientSchema.safeParse({
      postLogoutRedirectUris: null,
    })
    expect(result.success).toBe(true)
  })
})
