import { describe, it, expect } from 'vitest'
import {
  buildOidcDiscovery,
  buildOAuthServerMetadata,
  getIssuer,
  describeScopeFr,
  parseScopes,
  safeRedirectPath,
  SCOPE_DESCRIPTIONS_FR,
} from '~/lib/oidc'

const BASE = 'https://auth.klui.fr'
const ISSUER = 'https://auth.klui.fr/api/auth'

describe('OIDC discovery', () => {
  it('appends /api/auth to issuer', () => {
    expect(getIssuer('https://auth.klui.fr')).toBe(ISSUER)
    expect(getIssuer('https://auth.klui.fr/')).toBe(ISSUER)
    expect(getIssuer('https://auth.klui.fr///')).toBe(ISSUER)
  })

  it('builds valid OIDC discovery document', () => {
    const doc = buildOidcDiscovery(BASE)
    expect(doc.issuer).toBe(ISSUER)
    expect(doc.authorization_endpoint).toBe(`${ISSUER}/oauth2/authorize`)
    expect(doc.token_endpoint).toBe(`${ISSUER}/oauth2/token`)
    expect(doc.userinfo_endpoint).toBe(`${ISSUER}/oauth2/userinfo`)
    expect(doc.jwks_uri).toBe(`${ISSUER}/jwks`)
    expect(doc.end_session_endpoint).toBe(`${ISSUER}/oauth2/end-session`)
  })

  it('uses EdDSA as id_token signing alg (matches runtime)', () => {
    const doc = buildOidcDiscovery(BASE)
    expect(doc.id_token_signing_alg_values_supported).toEqual(['EdDSA'])
  })

  it('includes required OIDC scopes', () => {
    const doc = buildOidcDiscovery(BASE)
    const scopes = doc.scopes_supported as string[]
    expect(scopes).toContain('openid')
    expect(scopes).toContain('profile')
    expect(scopes).toContain('email')
    expect(scopes).toContain('offline_access')
  })

  it('includes picture and email claims', () => {
    const doc = buildOidcDiscovery(BASE)
    const claims = doc.claims_supported as string[]
    expect(claims).toContain('picture')
    expect(claims).toContain('email')
    expect(claims).toContain('name')
  })

  it('builds valid OAuth server metadata', () => {
    const doc = buildOAuthServerMetadata(BASE)
    expect(doc.issuer).toBe(ISSUER)
    expect(doc.authorization_endpoint).toBe(`${ISSUER}/oauth2/authorize`)
    expect(doc.token_endpoint).toBe(`${ISSUER}/oauth2/token`)
    expect(doc.jwks_uri).toBe(`${ISSUER}/jwks`)
  })
})

describe('scope helpers', () => {
  it('parses space-separated scopes', () => {
    expect(parseScopes('openid profile email')).toEqual([
      'openid',
      'profile',
      'email',
    ])
  })

  it('handles null/undefined/empty scope', () => {
    expect(parseScopes(null)).toEqual([])
    expect(parseScopes(undefined)).toEqual([])
    expect(parseScopes('')).toEqual([])
    expect(parseScopes('   ')).toEqual([])
  })

  it('describes known scopes in French', () => {
    expect(describeScopeFr('openid')).toContain('identité')
    expect(describeScopeFr('profile')).toContain('profil')
    expect(describeScopeFr('email')).toContain('e-mail')
    expect(describeScopeFr('offline_access')).toContain('connecté')
  })

  it('falls back to raw scope for unknown scopes', () => {
    expect(describeScopeFr('custom:scope')).toBe('custom:scope')
  })

  it('has French descriptions for all standard scopes', () => {
    for (const scope of ['openid', 'profile', 'email', 'offline_access']) {
      expect(SCOPE_DESCRIPTIONS_FR[scope]).toBeDefined()
      expect(SCOPE_DESCRIPTIONS_FR[scope].length).toBeGreaterThan(0)
    }
  })
})

describe('safeRedirectPath', () => {
  it('allows safe relative paths', () => {
    expect(safeRedirectPath('/')).toBe('/')
    expect(safeRedirectPath('/dashboard')).toBe('/dashboard')
    expect(safeRedirectPath('/oauth/consent?client_id=abc')).toBe(
      '/oauth/consent?client_id=abc',
    )
  })

  it('rejects protocol-relative URLs', () => {
    expect(safeRedirectPath('//evil.com')).toBe('/')
    expect(safeRedirectPath('//evil.com/path')).toBe('/')
  })

  it('rejects absolute URLs', () => {
    expect(safeRedirectPath('https://evil.com')).toBe('/')
    expect(safeRedirectPath('http://evil.com')).toBe('/')
  })

  it('rejects non-path strings', () => {
    expect(safeRedirectPath('javascript:alert(1)')).toBe('/')
    expect(safeRedirectPath('data:text/html,<script>')).toBe('/')
  })

  it('falls back to / for null/undefined/empty', () => {
    expect(safeRedirectPath(null)).toBe('/')
    expect(safeRedirectPath(undefined)).toBe('/')
    expect(safeRedirectPath('')).toBe('/')
  })
})
