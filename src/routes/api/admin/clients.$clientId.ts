import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { requireAdmin } from '~/lib/auth-helpers'
import {
  getOidcClient,
  updateOidcClient,
  deleteOidcClient,
} from '~/services/oidc-client.service'
import { errorResponse, parseBody } from '../-helpers'

/**
 * `/api/admin/clients/$clientId` — admin-only single-client operations.
 *
 * GET    -> `{ client: OidcClientDTO }`
 * PATCH  -> body `{ name?, redirectUris?, ... }` -> `{ client: OidcClientDTO }`
 * DELETE -> `{ ok: true }`
 */

const updateClientSchema = z.object({
  name: z.string().min(1).optional(),
  redirectUris: z.array(z.string().url()).min(1).optional(),
  postLogoutRedirectUris: z.array(z.string().url()).nullable().optional(),
  skipConsent: z.boolean().optional(),
  enableEndSession: z.boolean().optional(),
  disabled: z.boolean().optional(),
})

export const Route = createFileRoute('/api/admin/clients/$clientId')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const auth = await requireAdmin(request)
        if ('response' in auth) return auth.response
        try {
          const client = await getOidcClient(params.clientId)
          return Response.json({ client })
        } catch (err) {
          return errorResponse(err)
        }
      },
      PATCH: async ({ request, params }) => {
        const auth = await requireAdmin(request)
        if ('response' in auth) return auth.response
        const body = await parseBody(request, updateClientSchema)
        if ('response' in body) return body.response
        try {
          const client = await updateOidcClient(params.clientId, body.data)
          return Response.json({ client })
        } catch (err) {
          return errorResponse(err)
        }
      },
      DELETE: async ({ request, params }) => {
        const auth = await requireAdmin(request)
        if ('response' in auth) return auth.response
        try {
          await deleteOidcClient(params.clientId)
          return Response.json({ ok: true })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
