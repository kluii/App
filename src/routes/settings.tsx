import { createFileRoute, redirect } from '@tanstack/react-router'

/**
 * `/settings` — legacy redirect to `/account`.
 */
export const Route = createFileRoute('/settings')({
  beforeLoad: () => {
    throw redirect({ to: '/account' })
  },
})
