/**
 * OIDC discovery and claim helpers.
 *
 * Pure functions for building OIDC discovery documents and mapping
 * scope strings to human-readable French descriptions for the consent
 * screen. Kept free of server-only imports so they are unit-testable.
 */

/** Base URL of this identity provider. */
export function getIssuer(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, '')
}

/**
 * Build the OIDC discovery document for `/.well-known/openid-configuration`.
 */
export function buildOidcDiscovery(baseUrl: string): Record<string, unknown> {
  const issuer = getIssuer(baseUrl)
  return {
    issuer,
    authorization_endpoint: `${issuer}/api/auth/oauth2/authorize`,
    token_endpoint: `${issuer}/api/auth/oauth2/token`,
    userinfo_endpoint: `${issuer}/api/auth/oauth2/userinfo`,
    jwks_uri: `${issuer}/api/auth/jwks`,
    end_session_endpoint: `${issuer}/api/auth/oauth2/end-session`,
    registration_endpoint: `${issuer}/api/auth/oauth2/register`,
    revocation_endpoint: `${issuer}/api/auth/oauth2/revoke`,
    introspection_endpoint: `${issuer}/api/auth/oauth2/introspect`,
    scopes_supported: ['openid', 'profile', 'email', 'offline_access'],
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: [
      'authorization_code',
      'client_credentials',
      'refresh_token',
    ],
    subject_types_supported: ['public'],
    id_token_signing_alg_values_supported: ['RS256'],
    token_endpoint_auth_methods_supported: [
      'client_secret_basic',
      'client_secret_post',
      'none',
    ],
    claims_supported: [
      'sub',
      'iss',
      'aud',
      'exp',
      'iat',
      'name',
      'picture',
      'email',
      'email_verified',
    ],
    code_challenge_methods_supported: ['S256'],
  }
}

/**
 * Build the OAuth 2.0 authorization server metadata document for
 * `/.well-known/oauth-authorization-server`.
 */
export function buildOAuthServerMetadata(
  baseUrl: string,
): Record<string, unknown> {
  const issuer = getIssuer(baseUrl)
  return {
    issuer,
    authorization_endpoint: `${issuer}/api/auth/oauth2/authorize`,
    token_endpoint: `${issuer}/api/auth/oauth2/token`,
    jwks_uri: `${issuer}/api/auth/jwks`,
    registration_endpoint: `${issuer}/api/auth/oauth2/register`,
    revocation_endpoint: `${issuer}/api/auth/oauth2/revoke`,
    introspection_endpoint: `${issuer}/api/auth/oauth2/introspect`,
    scopes_supported: ['openid', 'profile', 'email', 'offline_access'],
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: [
      'authorization_code',
      'client_credentials',
      'refresh_token',
    ],
    token_endpoint_auth_methods_supported: [
      'client_secret_basic',
      'client_secret_post',
      'none',
    ],
    code_challenge_methods_supported: ['S256'],
  }
}

/** Human-readable French descriptions for OIDC scopes. */
export const SCOPE_DESCRIPTIONS_FR: Record<string, string> = {
  openid: 'Confirmer votre identité (OpenID Connect)',
  profile: 'Accéder à votre nom et à votre photo de profil',
  email: 'Accéder à votre adresse e-mail',
  offline_access:
    'Rester connecté même lorsque vous fermez l’application (jeton de rafraîchissement)',
}

/**
 * Map a scope string to its French description. Unknown scopes fall back
 * to the raw scope name.
 */
export function describeScopeFr(scope: string): string {
  return SCOPE_DESCRIPTIONS_FR[scope] ?? scope
}

/**
 * Parse a space-separated scope string into individual scopes.
 */
export function parseScopes(scope: string | null | undefined): string[] {
  if (!scope) return []
  return scope
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
}
