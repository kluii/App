import { createFileRoute } from '@tanstack/react-router'
import { getHubApps } from '~/lib/hub-apps'
import { fetchAllWidgets } from '~/lib/hub-widgets'
import { requireUser, handle } from '../-helpers'

/**
 * `GET /api/hub/widgets` — aggregated widget data from configured Klui apps.
 *
 * For each configured app, signs a short-lived (30s) EdDSA JWT with the
 * app's audience and fetches `${appUrl}/api/v1/widget` in parallel.
 * Returns per-app status: `ok` | `unlinked` | `error`. Never throws —
 * one app being down must not break the page.
 */
export const Route = createFileRoute('/api/hub/widgets')({
  server: {
    handlers: {
      GET: async ({ request }) =>
        handle(async () => {
          const auth = await requireUser(request)
          if ('response' in auth) return auth.response

          const apps = getHubApps()
          const widgets = await fetchAllWidgets(apps, auth.user)

          return Response.json(widgets)
        }),
    },
  },
})
