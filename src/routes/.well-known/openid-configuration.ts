import { createFileRoute } from '@tanstack/react-router'
import { auth } from '~/lib/auth'

/**
 * `/.well-known/openid-configuration` — OIDC discovery document.
 *
 * Proxies to the Better Auth handler which serves the discovery document
 * registered by `@better-auth/oauth-provider` at
 * `/api/auth/.well-known/openid-configuration`.
 */
export const Route = createFileRoute('/.well-known/openid-configuration')({
  server: {
    handlers: {
      GET: ({ request }) => {
        const url = new URL(request.url)
        const proxied = new URL(request.url)
        proxied.pathname = '/api/auth/.well-known/openid-configuration'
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
