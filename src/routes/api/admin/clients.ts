import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { requireAdmin } from '~/lib/auth-helpers'
import {
  listOidcClients,
  createOidcClient,
} from '~/services/oidc-client.service'
import { errorResponse, parseBody } from '../-helpers'

/**
 * `/api/admin/clients` — admin-only OIDC client management.
 *
 * GET  -> `{ clients: OidcClientDTO[] }` (no secrets)
 * POST -> body `{ name, redirectUris, ... }` -> `{ client: OidcClientCreatedDTO }`
 *         (includes plaintext `clientSecret` ONCE)
 */

/** Zod schema for http:/https: URLs only. */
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

export const Route = createFileRoute('/api/admin/clients')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const auth = await requireAdmin(request)
        if ('response' in auth) return auth.response
        try {
          const clients = await listOidcClients()
          return Response.json({ clients })
        } catch (err) {
          return errorResponse(err)
        }
      },
      POST: async ({ request }) => {
        const auth = await requireAdmin(request)
        if ('response' in auth) return auth.response
        const body = await parseBody(request, createClientSchema)
        if ('response' in body) return body.response
        try {
          const result = await createOidcClient(body.data, auth.user.id)
          return Response.json(
            {
              client: { ...result.client, clientSecret: result.clientSecret },
            },
            { status: 201 },
          )
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
