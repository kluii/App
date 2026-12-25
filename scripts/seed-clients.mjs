#!/usr/bin/env node
/**
 * Seed OIDC clients — idempotently register Klui ecosystem apps.
 *
 * Usage:
 *   node scripts/seed-clients.mjs
 *
 * Environment:
 *   DATABASE_URL       — PostgreSQL connection string
 *   KLUI_BOARD_URL     — Base URL of Klui Board (default: http://localhost:3001)
 *   KLUI_TODO_URL      — Base URL of Klui Todo (default: http://localhost:3003)
 *
 * The script is idempotent: running it multiple times will not create
 * duplicate clients. Existing clients (matched by name) are skipped.
 * Newly created client secrets are printed to stdout exactly once.
 */
import postgres from 'postgres'
import { createHash, randomUUID } from 'node:crypto'

const DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgres://postgres:postgres@localhost:5432/klui_auth'

const KLUI_BOARD_URL = process.env.KLUI_BOARD_URL ?? 'http://localhost:3001'
const KLUI_TODO_URL = process.env.KLUI_TODO_URL ?? 'http://localhost:3003'

const CLIENTS = [
  {
    name: 'Klui Board',
    redirectUris: [
      `${KLUI_BOARD_URL}/api/auth/callback/klui`,
      `${KLUI_BOARD_URL}/api/auth/oauth2/callback/klui`,
    ],
    postLogoutRedirectUris: [`${KLUI_BOARD_URL}/login`],
    skipConsent: true,
    enableEndSession: true,
  },
  {
    name: 'Klui Todo',
    redirectUris: [
      `${KLUI_TODO_URL}/api/auth/callback/klui`,
      `${KLUI_TODO_URL}/api/auth/oauth2/callback/klui`,
    ],
    postLogoutRedirectUris: [`${KLUI_TODO_URL}/login`],
    skipConsent: true,
    enableEndSession: true,
  },
]

const sql = postgres(DATABASE_URL, { max: 1 })

function hashSecret(secret) {
  // Match @better-auth/oauth-provider defaultHasher:
  // SHA-256 digest, then unpadded base64url (43 chars).
  return createHash('sha256').update(secret).digest('base64url')
}

async function main() {
  console.log('[seed] Checking existing OIDC clients...')

  const existing = await sql`
    SELECT client_id, name FROM oauth_client
  `
  const existingNames = new Set(existing.map((r) => r.name))

  for (const client of CLIENTS) {
    if (existingNames.has(client.name)) {
      console.log(`[seed] Skipping "${client.name}" (already exists)`)
      continue
    }

    const clientId = randomUUID()
    const clientSecret = randomUUID() + randomUUID()
    const hashedSecret = hashSecret(clientSecret)
    const now = new Date()

    await sql`
      INSERT INTO oauth_client (
        id, client_id, client_secret, name, redirect_uris,
        post_logout_redirect_uris, skip_consent, enable_end_session,
        disabled, scopes, token_endpoint_auth_method, grant_types,
        response_types, require_pkce, created_at, updated_at
      ) VALUES (
        ${randomUUID()}, ${clientId}, ${hashedSecret}, ${client.name},
        ${client.redirectUris}, ${client.postLogoutRedirectUris},
        ${client.skipConsent}, ${client.enableEndSession},
        false, ${['openid', 'profile', 'email', 'offline_access']},
        'client_secret_post', ${['authorization_code', 'refresh_token']},
        ${['code']}, true, ${now}, ${now}
      )
    `

    console.log(`[seed] Created "${client.name}"`)
    console.log(`  client_id:     ${clientId}`)
    console.log(`  client_secret: ${clientSecret}`)
    console.log('')
  }

  console.log('[seed] Done.')
  await sql.end()
}

main().catch((err) => {
  console.error('[seed] Failed:', err)
  process.exit(1)
})
