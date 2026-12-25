import { createAuthClient } from 'better-auth/react'

/**
 * Better Auth client for React components.
 *
 * Provides hooks like `useSession`, `signIn`, `signUp`, `signOut`.
 */
export const authClient = createAuthClient()

export const {
  useSession,
  signIn,
  signUp,
  signOut,
} = authClient
