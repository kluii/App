import { eq } from 'drizzle-orm'
import { db } from '~/db'
import { oauthClient as oauthClientTable } from '~/db/schema'
import type { OidcClientDTO } from '~/types/auth'
import { badRequest, notFound } from './errors'

/**
 * OIDC client service — admin management of registered OAuth/OIDC clients.
 *
 * All functions operate directly on the `oauth_client` table. Client secrets
 * are stored hashed by `@better-auth/oauth-provider` (via `storeClientSecret`)
 * and are NEVER returned by list/get operations.
 */

function rowToDTO(row: typeof oauthClientTable.$inferSelect): OidcClientDTO {
  return {
    clientId: row.clientId,
    name: row.name,
    redirectUris: row.redirectUris ?? [],
    postLogoutRedirectUris: row.postLogoutRedirectUris ?? null,
    skipConsent: row.skipConsent ?? false,
    enableEndSession: row.enableEndSession ?? false,
    disabled: row.disabled ?? false,
    scopes: row.scopes ?? null,
    createdAt: row.createdAt?.toISOString() ?? null,
    updatedAt: row.updatedAt?.toISOString() ?? null,
  }
}

/** List all registered OIDC clients (without secrets). */
export async function listOidcClients(): Promise<OidcClientDTO[]> {
  const rows = await db
    .select()
    .from(oauthClientTable)
    .orderBy(oauthClientTable.createdAt)
  return rows.map(rowToDTO)
}

/** Get a single OIDC client by clientId (without secret). */
export async function getOidcClient(
  clientId: string,
): Promise<OidcClientDTO> {
  const rows = await db
    .select()
    .from(oauthClientTable)
    .where(eq(oauthClientTable.clientId, clientId))
    .limit(1)
  const row = rows[0]
  if (!row) throw notFound('Client not found')
  return rowToDTO(row)
}

export interface CreateOidcClientInput {
  name: string
  redirectUris: string[]
  postLogoutRedirectUris?: string[]
  skipConsent?: boolean
  enableEndSession?: boolean
  scopes?: string[]
}

export interface CreateOidcClientResult {
  client: OidcClientDTO
  clientSecret: string
}

/**
 * Create a new OIDC client. Generates a `clientId` and plaintext
 * `clientSecret`; the secret is hashed before storage and returned
 * exactly once in the result.
 */
export async function createOidcClient(
  input: CreateOidcClientInput,
  ownerUserId?: string,
): Promise<CreateOidcClientResult> {
  const name = input.name.trim()
  if (!name) throw badRequest('Client name is required')
  if (input.redirectUris.length === 0) {
    throw badRequest('At least one redirect URI is required')
  }
  for (const uri of input.redirectUris) {
    try {
      new URL(uri)
    } catch {
      throw badRequest(`Invalid redirect URI: ${uri}`)
    }
  }

  // Generate credentials.
  const clientId = crypto.randomUUID()
  const clientSecret = crypto.randomUUID() + crypto.randomUUID()

  // Hash the secret the same way @better-auth/oauth-provider does
  // (SHA-256 hex) so the token endpoint can verify it.
  const encoder = new TextEncoder()
  const data = encoder.encode(clientSecret)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hashedSecret = hashArray
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')

  const now = new Date()
  await db.insert(oauthClientTable).values({
    id: crypto.randomUUID(),
    clientId,
    clientSecret: hashedSecret,
    name,
    redirectUris: input.redirectUris,
    postLogoutRedirectUris: input.postLogoutRedirectUris ?? null,
    skipConsent: input.skipConsent ?? false,
    enableEndSession: input.enableEndSession ?? false,
    disabled: false,
    scopes: input.scopes ?? ['openid', 'profile', 'email', 'offline_access'],
    tokenEndpointAuthMethod: 'client_secret_basic',
    grantTypes: ['authorization_code', 'refresh_token'],
    responseTypes: ['code'],
    requirePKCE: false,
    userId: ownerUserId ?? null,
    createdAt: now,
    updatedAt: now,
  })

  const client = await getOidcClient(clientId)
  return { client, clientSecret }
}

export interface UpdateOidcClientInput {
  name?: string
  redirectUris?: string[]
  postLogoutRedirectUris?: string[] | null
  skipConsent?: boolean
  enableEndSession?: boolean
  disabled?: boolean
}

/** Update an existing OIDC client. */
export async function updateOidcClient(
  clientId: string,
  input: UpdateOidcClientInput,
): Promise<OidcClientDTO> {
  const existing = await getOidcClient(clientId)

  const updates: Partial<typeof oauthClientTable.$inferInsert> = {
    updatedAt: new Date(),
  }

  if (input.name !== undefined) {
    const name = input.name.trim()
    if (!name) throw badRequest('Client name cannot be empty')
    updates.name = name
  }
  if (input.redirectUris !== undefined) {
    if (input.redirectUris.length === 0) {
      throw badRequest('At least one redirect URI is required')
    }
    for (const uri of input.redirectUris) {
      try {
        new URL(uri)
      } catch {
        throw badRequest(`Invalid redirect URI: ${uri}`)
      }
    }
    updates.redirectUris = input.redirectUris
  }
  if (input.postLogoutRedirectUris !== undefined) {
    updates.postLogoutRedirectUris = input.postLogoutRedirectUris
  }
  if (input.skipConsent !== undefined) {
    updates.skipConsent = input.skipConsent
  }
  if (input.enableEndSession !== undefined) {
    updates.enableEndSession = input.enableEndSession
  }
  if (input.disabled !== undefined) {
    updates.disabled = input.disabled
  }

  await db
    .update(oauthClientTable)
    .set(updates)
    .where(eq(oauthClientTable.clientId, clientId))

  return getOidcClient(clientId)
}

/** Delete an OIDC client and all its tokens/consents (cascade). */
export async function deleteOidcClient(clientId: string): Promise<void> {
  const existing = await getOidcClient(clientId)
  await db
    .delete(oauthClientTable)
    .where(eq(oauthClientTable.clientId, clientId))
}
