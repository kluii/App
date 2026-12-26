import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { setAvatar, removeAvatar } from '~/services/user.service'
import { validateAvatarDataUrl } from '~/lib/avatar-upload'
import { errorResponse, parseBody, requireUser } from './-helpers'

/**
 * `/api/me/avatar` — custom profile picture management.
 *
 * POST   -> body `{ dataUrl: string }` -> `{ user: UserDTO }`
 * DELETE -> `{ user: UserDTO }` (reverts to the generated identicon avatar)
 */

const postAvatarSchema = z.object({
  dataUrl: z.string().min(1),
})

export const Route = createFileRoute('/api/me/avatar')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = await requireUser(request)
        if ('response' in auth) return auth.response
        const body = await parseBody(request, postAvatarSchema)
        if ('response' in body) return body.response

        const validation = validateAvatarDataUrl(body.data.dataUrl)
        if (!validation.valid) {
          return Response.json(
            { error: validation.error ?? 'Invalid avatar image' },
            { status: 400 },
          )
        }

        try {
          const user = await setAvatar(auth.user, body.data.dataUrl)
          return Response.json({ user })
        } catch (err) {
          return errorResponse(err)
        }
      },
      DELETE: async ({ request }) => {
        const auth = await requireUser(request)
        if ('response' in auth) return auth.response
        try {
          const user = await removeAvatar(auth.user)
          return Response.json({ user })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
