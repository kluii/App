import { describe, it, expect } from 'vitest'
import {
  generateKeyPair,
  exportJWK,
  importJWK,
  jwtVerify,
  createLocalJWKSet,
} from 'jose'
import {
  buildWidgetTokenPayload,
  signWidgetTokenWithKey,
  getWidgetTokenIssuer,
  WIDGET_TOKEN_TTL_SECONDS,
} from '~/lib/widget-jwt'

describe('getWidgetTokenIssuer', () => {
  it('appends /api/auth to base URL', () => {
    expect(getWidgetTokenIssuer('https://app.klui.fr')).toBe(
      'https://app.klui.fr/api/auth',
    )
  })

  it('strips trailing slashes', () => {
    expect(getWidgetTokenIssuer('https://app.klui.fr/')).toBe(
      'https://app.klui.fr/api/auth',
    )
    expect(getWidgetTokenIssuer('https://app.klui.fr///')).toBe(
      'https://app.klui.fr/api/auth',
    )
  })
})

describe('buildWidgetTokenPayload', () => {
  it('builds correct claims with 30s expiry', () => {
    const now = 1_700_000_000
    const payload = buildWidgetTokenPayload(
      { sub: 'user-123', email: 'u@example.fr', aud: 'klui-todo' },
      'https://app.klui.fr/api/auth',
      now,
    )
    expect(payload).toEqual({
      iss: 'https://app.klui.fr/api/auth',
      sub: 'user-123',
      email: 'u@example.fr',
      aud: 'klui-todo',
      iat: now,
      exp: now + WIDGET_TOKEN_TTL_SECONDS,
    })
  })

  it('exp is exactly 30s after iat', () => {
    const now = 1_700_000_000
    const payload = buildWidgetTokenPayload(
      { sub: 'u', email: 'e', aud: 'a' },
      'https://x.fr/api/auth',
      now,
    )
    expect((payload.exp as number) - (payload.iat as number)).toBe(30)
    expect(WIDGET_TOKEN_TTL_SECONDS).toBe(30)
  })
})

describe('signWidgetTokenWithKey — cryptographic round-trip', () => {
  it('signs and verifies a valid EdDSA JWT with correct claims and kid', async () => {
    // Generate a real Ed25519 key pair
    const { publicKey, privateKey } = await generateKeyPair('EdDSA', {
      crv: 'Ed25519',
      extractable: true,
    })
    const publicJwk = await exportJWK(publicKey)
    const kid = 'test-key-1'
    publicJwk.kid = kid
    publicJwk.alg = 'EdDSA'
    publicJwk.use = 'sig'

    const issuer = 'https://app.klui.fr/api/auth'
    const now = Math.floor(Date.now() / 1000)
    const payload = buildWidgetTokenPayload(
      { sub: 'user-abc', email: 'user@klui.fr', aud: 'klui-todo' },
      issuer,
      now,
    )

    // Sign with the private key
    const token = await signWidgetTokenWithKey(payload, privateKey, kid)

    // Verify with jose against the public JWK
    const JWKS = createLocalJWKSet({ keys: [publicJwk] })
    const { payload: verified, protectedHeader } = await jwtVerify(token, JWKS, {
      issuer,
      audience: 'klui-todo',
    })

    // Assert header
    expect(protectedHeader.alg).toBe('EdDSA')
    expect(protectedHeader.kid).toBe(kid)

    // Assert claims
    expect(verified.iss).toBe(issuer)
    expect(verified.sub).toBe('user-abc')
    expect(verified.email).toBe('user@klui.fr')
    expect(verified.aud).toBe('klui-todo')
    expect(verified.iat).toBe(now)
    expect(verified.exp).toBe(now + 30)
    expect((verified.exp as number) - (verified.iat as number)).toBeLessThanOrEqual(30)
  })

  it('produces different kids for different keys', async () => {
    const { privateKey: pk1 } = await generateKeyPair('EdDSA', { extractable: true })
    const { privateKey: pk2 } = await generateKeyPair('EdDSA', { extractable: true })

    const payload = buildWidgetTokenPayload(
      { sub: 'u', email: 'e', aud: 'klui-board' },
      'https://app.klui.fr/api/auth',
    )

    const token1 = await signWidgetTokenWithKey(payload, pk1, 'kid-1')
    const token2 = await signWidgetTokenWithKey(payload, pk2, 'kid-2')

    const header1 = JSON.parse(
      Buffer.from(token1.split('.')[0], 'base64url').toString(),
    )
    const header2 = JSON.parse(
      Buffer.from(token2.split('.')[0], 'base64url').toString(),
    )

    expect(header1.kid).toBe('kid-1')
    expect(header2.kid).toBe('kid-2')
    expect(header1.alg).toBe('EdDSA')
    expect(header2.alg).toBe('EdDSA')
  })

  it('verification fails with wrong audience', async () => {
    const { publicKey, privateKey } = await generateKeyPair('EdDSA', {
      extractable: true,
    })
    const publicJwk = await exportJWK(publicKey)
    publicJwk.kid = 'k1'
    publicJwk.alg = 'EdDSA'

    const payload = buildWidgetTokenPayload(
      { sub: 'u', email: 'e', aud: 'klui-todo' },
      'https://app.klui.fr/api/auth',
    )
    const token = await signWidgetTokenWithKey(payload, privateKey, 'k1')

    const JWKS = createLocalJWKSet({ keys: [publicJwk] })
    await expect(
      jwtVerify(token, JWKS, {
        issuer: 'https://app.klui.fr/api/auth',
        audience: 'klui-board', // wrong audience
      }),
    ).rejects.toThrow()
  })

  it('verification fails with wrong issuer', async () => {
    const { publicKey, privateKey } = await generateKeyPair('EdDSA', {
      extractable: true,
    })
    const publicJwk = await exportJWK(publicKey)
    publicJwk.kid = 'k1'
    publicJwk.alg = 'EdDSA'

    const payload = buildWidgetTokenPayload(
      { sub: 'u', email: 'e', aud: 'klui-todo' },
      'https://app.klui.fr/api/auth',
    )
    const token = await signWidgetTokenWithKey(payload, privateKey, 'k1')

    const JWKS = createLocalJWKSet({ keys: [publicJwk] })
    await expect(
      jwtVerify(token, JWKS, {
        issuer: 'https://evil.fr/api/auth', // wrong issuer
        audience: 'klui-todo',
      }),
    ).rejects.toThrow()
  })
})
