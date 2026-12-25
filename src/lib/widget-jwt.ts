/**
 * Short-lived EdDSA widget JWT signing.
 *
 * Signs 30-second JWTs using the exact same active signing key that
 * Better Auth's `jwt` plugin publishes at `/api/auth/jwks`. Downstream
 * Klui apps (Todo, Board) verify these tokens against that JWKS to
 * authenticate server-to-server widget data requests.
 *
 * Key resolution and signing delegate to Better Auth's own `signJWT`
 * so the `kid` header always matches a key present in the JWKS. If the
 * `jwks` table is empty on first boot, the plugin auto-mints an EdDSA
 * key on demand — signing never fails on a fresh instance.
 */

import { auth, BETTER_AUTH_URL } from '~/lib/auth'
import { signJWT } from 'better-auth/plugins/jwt'
import { SignJWT, importJWK, exportJWK, generateKeyPair } from 'jose'

/** Widget token lifetime in seconds. */
export const WIDGET_TOKEN_TTL_SECONDS = 30

/** OIDC issuer — matches `/.well-known/openid-configuration`. */
export function getWidgetTokenIssuer(baseUrl: string = BETTER_AUTH_URL): string {
  return `${baseUrl.replace(/\/+$/, '')}/api/auth`
}

export interface WidgetTokenClaims {
  sub: string
  email: string
  aud: string
}

/**
 * Build the JWT payload for a widget token. Pure — exported for testing.
 */
export function buildWidgetTokenPayload(
  claims: WidgetTokenClaims,
  issuer: string,
  now: number = Math.floor(Date.now() / 1000),
): Record<string, unknown> {
  return {
    iss: issuer,
    sub: claims.sub,
    email: claims.email,
    aud: claims.aud,
    iat: now,
    exp: now + WIDGET_TOKEN_TTL_SECONDS,
  }
}

/**
 * Sign a widget token payload with an EdDSA private key. Pure — exported
 * for testing. The protected header includes `alg: "EdDSA"` and `kid`.
 */
export async function signWidgetTokenWithKey(
  payload: Record<string, unknown>,
  privateKey: CryptoKey | Uint8Array,
  kid: string,
): Promise<string> {
  const jwt = new SignJWT(payload)
    .setProtectedHeader({ alg: 'EdDSA', kid })
    .setIssuer(payload.iss as string)
    .setAudience(payload.aud as string)
    .setExpirationTime(payload.exp as number)

  if (payload.iat) jwt.setIssuedAt(payload.iat as number)
  if (payload.sub) jwt.setSubject(payload.sub as string)

  return jwt.sign(privateKey)
}

// ---------------------------------------------------------------------------
// Better Auth context — resolves the active signing key from the JWKS table
// ---------------------------------------------------------------------------

type SigningContext = Parameters<typeof signJWT>[0]

let cachedCtx: SigningContext | null = null

/**
 * Build a minimal endpoint-context shim around the Better Auth
 * context. `signJWT` only reads `ctx.context.*` (adapter, secretConfig,
 * options, logger), all of which live on the AuthContext.
 */
async function getSigningContext(): Promise<SigningContext> {
  if (cachedCtx) return cachedCtx
  const authContext = await auth.$context
  cachedCtx = { context: authContext } as unknown as SigningContext
  return cachedCtx
}

/**
 * Sign a short-lived (30s) EdDSA JWT for a Klui app widget request.
 *
 * Uses Better Auth's own `signJWT` so the `kid` header matches the active
 * key published at `/api/auth/jwks`. Auto-mints a key on first boot.
 */
export async function signWidgetToken(
  claims: WidgetTokenClaims,
): Promise<string> {
  const ctx = await getSigningContext()
  const payload = buildWidgetTokenPayload(claims, getWidgetTokenIssuer())

  return signJWT(ctx, { payload })
}
