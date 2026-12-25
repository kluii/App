import { createFileRoute } from '@tanstack/react-router'
import { sql as drizzleSql } from 'drizzle-orm'
import { db } from '~/db'
import { parseWinkfoldStyle } from '~/lib/avatar'
import { GITHUB_ENABLED, DISCORD_ENABLED } from '~/lib/auth'
import type { PublicConfigDTO } from '~/types/auth'

/**
 * Public runtime configuration.
 *
 * Returns whether signups are allowed, which OAuth providers are configured,
 * which Winkfold avatar style is active, and whether any users exist yet.
 *
 * No authentication required — this is intentionally public.
 */
export const Route = createFileRoute('/api/config')({
  server: {
    handlers: {
      GET: async () => {
        const allowSignup = (process.env.ALLOW_SIGNUP ?? 'true') !== 'false'
        const winkfoldStyle = parseWinkfoldStyle(process.env.WINKFOLD_STYLE)

        let hasUsers = false
        try {
          const result = await db.execute<{ count: number }>(
            drizzleSql`SELECT count(*)::int AS count FROM "user"`,
          )
          const row = Array.isArray(result)
            ? result[0]
            : (result as unknown as { rows: { count: number }[] }).rows?.[0]
          hasUsers = Number(row?.count ?? 0) > 0
        } catch {
          hasUsers = false
        }

        const body: PublicConfigDTO = {
          allowSignup: !hasUsers ? true : allowSignup,
          githubEnabled: GITHUB_ENABLED,
          discordEnabled: DISCORD_ENABLED,
          winkfoldStyle,
          hasUsers,
        }

        return Response.json(body)
      },
    },
  },
})
