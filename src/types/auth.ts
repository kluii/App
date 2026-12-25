/**
 * Shared domain contracts for Klui.
 */

// ---------------------------------------------------------------------------
// User & Auth
// ---------------------------------------------------------------------------

/** Server-wide user role. */
export type UserRole = 'admin' | 'user'

/** Public user DTO — safe to expose to any authenticated client. */
export interface UserDTO {
  id: string
  name: string
  email: string
  role: UserRole
  /** Custom uploaded profile picture as a validated data URL, or null. */
  image: string | null
  /** Optional Winkfold style preference override. */
  winkfoldStyle: string | null
  createdAt: string
}

/** Result of resolving a request to its owning user (session). */
export interface ResolvedUser {
  id: string
  name: string
  email: string
  role: UserRole
  image: string | null
  winkfoldStyle: string | null
}

// ---------------------------------------------------------------------------
// OIDC Client
// ---------------------------------------------------------------------------

/** OIDC client summary — never includes the client secret. */
export interface OidcClientDTO {
  clientId: string
  name: string | null
  redirectUris: string[]
  postLogoutRedirectUris: string[] | null
  skipConsent: boolean
  enableEndSession: boolean
  disabled: boolean
  scopes: string[] | null
  createdAt: string | null
  updatedAt: string | null
}

/** OIDC client creation response — includes the plaintext secret ONCE. */
export interface OidcClientCreatedDTO extends OidcClientDTO {
  clientSecret: string
}

// ---------------------------------------------------------------------------
// Public runtime config
// ---------------------------------------------------------------------------

export interface PublicConfigDTO {
  allowSignup: boolean
  githubEnabled: boolean
  discordEnabled: boolean
  winkfoldStyle: string
  hasUsers: boolean
}

// ---------------------------------------------------------------------------
// Klui Hub
// ---------------------------------------------------------------------------

/** A configured Klui app in the hub launcher. */
export interface HubAppDTO {
  id: 'todo' | 'board'
  name: string
  description: string
  url: string
  icon: string
}

/** Widget data result for a single Klui app. */
export interface HubWidgetDTO {
  status: 'ok' | 'unlinked' | 'error'
  url: string
  data?: unknown
}

/** Aggregated widget response keyed by app id. */
export type HubWidgetsDTO = Partial<Record<'todo' | 'board', HubWidgetDTO>>
