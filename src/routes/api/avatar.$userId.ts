import { createFileRoute } from '@tanstack/react-router'
import { eq } from 'drizzle-orm'
import { db } from '~/db'
import { user as userTable } from '~/db/schema'
import { buildAvatarUrl, parseWinkfoldStyle } from '~/lib/avatar'

/**
 * `GET /api/avatar/$userId` — stable public avatar URL.
 *
 * Serves the user's custom uploaded avatar (data URL decoded to bytes)
 * when present, otherwise proxies the deterministic Winkfold SVG avatar.
 * Sets `Cache-Control: public, max-age=60, stale-while-revalidate=300`.
 * Returns 404 when the user does not exist.
 */
export const Route = createFileRoute('/api/avatar/$userId')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { userId } = params

        const rows = await db
          .select({
            id: userTable.id,
            email: userTable.email,
            image: userTable.image,
            winkfoldStyle: userTable.winkfoldStyle,
          })
          .from(userTable)
          .where(eq(userTable.id, userId))
          .limit(1)

        const user = rows[0]
        if (!user) {
          return new Response('Not found', { status: 404 })
        }

        const cacheHeaders = {
          'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
        }

        // Custom uploaded avatar — decode the data URL and serve raw bytes.
        if (user.image) {
          const match = user.image.match(/^data:([^;,]+);base64,(.+)$/s)
          if (match) {
            const [, mimeType, base64Payload] = match
            try {
              const binary = atob(base64Payload)
              const bytes = new Uint8Array(binary.length)
              for (let i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i)
              }
              return new Response(bytes, {
                headers: {
                  'Content-Type': mimeType,
                  ...cacheHeaders,
                },
              })
            } catch {
              // Fall through to Winkfold on decode failure.
            }
          }
        }

        // Winkfold generated avatar — proxy the external SVG.
        const style = parseWinkfoldStyle(
          user.winkfoldStyle ?? process.env.WINKFOLD_STYLE,
        )
        const winkfoldUrl = buildAvatarUrl(user.id, style)

        try {
          const upstream = await fetch(winkfoldUrl)
          if (!upstream.ok) {
            return new Response('Avatar upstream error', { status: 502 })
          }
          const svg = await upstream.text()
          return new Response(svg, {
            headers: {
              'Content-Type': 'image/svg+xml',
              ...cacheHeaders,
            },
          })
        } catch {
          return new Response('Avatar upstream unreachable', { status: 502 })
        }
      },
    },
  },
})
