import { eq } from 'drizzle-orm'
import { db } from '~/db'
import { user as userTable } from '~/db/schema'
import type { ResolvedUser, UserDTO } from '~/types/auth'
import { badRequest, forbidden, notFound } from './errors'

/**
 * User service — manages the authenticated user's own profile.
 */

export async function getMe(user: ResolvedUser): Promise<UserDTO> {
  const rows = await db
    .select()
    .from(userTable)
    .where(eq(userTable.id, user.id))
    .limit(1)

  const row = rows[0]
  if (!row) throw notFound('User not found')

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    image: row.image,
    winkfoldStyle: row.winkfoldStyle,
    createdAt: row.createdAt.toISOString(),
  }
}

/**
 * Winkfold style is an admin-only preference. Throws 403 when a
 * non-admin sends winkfoldStyle in a profile update.
 */
export function assertWinkfoldStyleAllowed(
  user: Pick<ResolvedUser, 'role'>,
  input: { name?: string; winkfoldStyle?: string | null },
): void {
  if (input.winkfoldStyle !== undefined && user.role !== 'admin') {
    throw forbidden('Only admins can change their Winkfold style')
  }
}

export async function updateMe(
  user: ResolvedUser,
  input: { name?: string; winkfoldStyle?: string | null },
): Promise<UserDTO> {
  assertWinkfoldStyleAllowed(user, input)

  const updates: Partial<typeof userTable.$inferInsert> = {
    updatedAt: new Date(),
  }

  if (input.name !== undefined) {
    const name = input.name.trim()
    if (!name) throw badRequest('Name cannot be empty')
    updates.name = name
  }

  if (input.winkfoldStyle !== undefined) {
    updates.winkfoldStyle = input.winkfoldStyle
  }

  await db.update(userTable).set(updates).where(eq(userTable.id, user.id))

  return getMe(user)
}

export async function setAvatar(
  user: ResolvedUser,
  dataUrl: string,
): Promise<UserDTO> {
  await db
    .update(userTable)
    .set({ image: dataUrl, updatedAt: new Date() })
    .where(eq(userTable.id, user.id))

  return getMe(user)
}

export async function removeAvatar(user: ResolvedUser): Promise<UserDTO> {
  await db
    .update(userTable)
    .set({ image: null, updatedAt: new Date() })
    .where(eq(userTable.id, user.id))

  return getMe(user)
}
