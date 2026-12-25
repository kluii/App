import { createFileRoute } from '@tanstack/react-router'
import { auth, isEmailSignupPath, withSignupLock } from '~/lib/auth'

/**
 * Catch-all handler forwarding all `/api/auth/*` requests to Better Auth.
 * Handles sign-in, sign-up, sign-out, session, callback, and all
 * `/api/auth/oauth2/*` endpoints registered by `@better-auth/oauth-provider`.
 */
export const Route = createFileRoute('/api/auth/$')({
  server: {
    handlers: {
      GET: ({ request }) => auth.handler(request),
      POST: ({ request }) =>
        isEmailSignupPath(new URL(request.url).pathname)
          ? withSignupLock(() => auth.handler(request))
          : auth.handler(request),
      PUT: ({ request }) => auth.handler(request),
      PATCH: ({ request }) => auth.handler(request),
      DELETE: ({ request }) => auth.handler(request),
    },
  },
})
