import { createFileRoute } from '@tanstack/react-router'
import { auth } from '~/lib/auth'

/**
 * `/.well-known/oauth-authorization-server` — OAuth 2.0 authorization
 * server metadata (RFC 8414).
 *
 * Proxies to the Better Auth handler which serves the metadata document
 * registered by `@better-auth/oauth-provider`.
 */
export const Route = createFileRoute('/.well-known/oauth-authorization-server')({
  server: {
    handlers: {
      GET: ({ request }) => {
        const proxied = new URL(request.url)
        proxied.pathname = '/api/auth/.well-known/oauth-authorization-server'
        return auth.handler(
          new Request(proxied.toString(), {
            method: request.method,
            headers: request.headers,
          }),
        )
      },
    },
  },
})
