import { auth } from '~/lib/auth'
import type { ResolvedUser } from '~/types/auth'

/**
 * Resolve an incoming HTTP request to its owning user via session cookie.
 *
 * @param request - The incoming Fetch API request.
 * @returns The resolved user, or null when unauthenticated.
 */
export async function resolveRequestUser(
  request: Request,
): Promise<ResolvedUser | null> {
  const session = await auth.api.getSession({
    headers: request.headers,
  })
  if (session?.user) {
    return {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      role: (session.user.role as 'admin' | 'user') ?? 'user',
      image: (session.user.image as string | null) ?? null,
      winkfoldStyle:
        (session.user.winkfoldStyle as string | null | undefined) ?? null,
    }
  }

  return null
}

/**
 * Require an authenticated admin user. Returns a 401/403 response when
 * the caller is unauthenticated or lacks the admin role.
 */
export async function requireAdmin(
  request: Request,
): Promise<{ user: ResolvedUser } | { response: Response }> {
  const user = await resolveRequestUser(request)
  if (!user) {
    return {
      response: Response.json(
        { error: 'Authentication required' },
        { status: 401 },
      ),
    }
  }
  if (user.role !== 'admin') {
    return {
      response: Response.json(
        { error: 'Admin role required' },
        { status: 403 },
      ),
    }
  }
  return { user }
}
