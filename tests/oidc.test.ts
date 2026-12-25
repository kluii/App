import { describe, it, expect } from 'vitest'
import {
  buildOidcDiscovery,
  buildOAuthServerMetadata,
  getIssuer,
  describeScopeFr,
  parseScopes,
  SCOPE_DESCRIPTIONS_FR,
} from '~/lib/oidc'

const BASE = 'https://auth.klui.fr'

describe('OIDC discovery', () => {
  it('strips trailing slashes from issuer', () => {
    expect(getIssuer('https://auth.klui.fr/')).toBe('https://auth.klui.fr')
    expect(getIssuer('https://auth.klui.fr///')).toBe('https://auth.klui.fr')
  })

  it('builds valid OIDC discovery document', () => {
    const doc = buildOidcDiscovery(BASE)
    expect(doc.issuer).toBe(BASE)
    expect(doc.authorization_endpoint).toBe(
      `${BASE}/api/auth/oauth2/authorize`,
    )
    expect(doc.token_endpoint).toBe(`${BASE}/api/auth/oauth2/token`)
    expect(doc.userinfo_endpoint).toBe(`${BASE}/api/auth/oauth2/userinfo`)
    expect(doc.jwks_uri).toBe(`${BASE}/api/auth/jwks`)
    expect(doc.end_session_endpoint).toBe(
      `${BASE}/api/auth/oauth2/end-session`,
    )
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
    expect(doc.issuer).toBe(BASE)
    expect(doc.authorization_endpoint).toBe(
      `${BASE}/api/auth/oauth2/authorize`,
    )
    expect(doc.token_endpoint).toBe(`${BASE}/api/auth/oauth2/token`)
    expect(doc.jwks_uri).toBe(`${BASE}/api/auth/jwks`)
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
