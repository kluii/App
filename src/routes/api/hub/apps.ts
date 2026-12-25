import { createFileRoute } from '@tanstack/react-router'
import { getHubApps } from '~/lib/hub-apps'

/**
 * `GET /api/hub/apps` — list configured Klui apps.
 *
 * Returns a safe public list: `{ id, name, description, url, icon }[]`.
 * No status pings — only apps whose env var is set are included.
 */
export const Route = createFileRoute('/api/hub/apps')({
  server: {
    handlers: {
      GET: () => {
        const apps = getHubApps().map(({ id, name, description, url, icon }) => ({
          id,
          name,
          description,
          url,
          icon,
        }))
        return Response.json({ apps })
      },
    },
  },
})
