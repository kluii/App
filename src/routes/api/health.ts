import { createFileRoute } from '@tanstack/react-router'
import { sql as drizzleSql } from 'drizzle-orm'
import { db } from '~/db'

/**
 * Health check endpoint.
 * Returns `{ ok: true }` when the server and database are reachable.
 */
export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: async () => {
        try {
          await db.execute(drizzleSql`SELECT 1`)
          return Response.json({ ok: true })
        } catch {
          return Response.json(
            { ok: false, error: 'Database unreachable' },
            { status: 503 },
          )
        }
      },
    },
  },
})
