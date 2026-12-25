/**
 * Avatar component — renders the user's avatar from the stable public
 * endpoint `/api/avatar/$userId`. Falls back to initials on error.
 */

import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getConfig } from '~/lib/api-client'
import type { WinkfoldStyle } from '~/lib/avatar'

interface AvatarProps {
  userId: string
  name: string
  size?: number
  className?: string
}

/** Hook to get the active Winkfold style from server config. */
export function useWinkfoldStyle(): WinkfoldStyle {
  const { data } = useQuery({
    queryKey: ['config'],
    queryFn: getConfig,
    staleTime: Infinity,
  })
  return (data?.winkfoldStyle as WinkfoldStyle) ?? 'stamps'
}

export function Avatar({
  userId,
  name,
  size = 32,
  className = '',
}: AvatarProps) {
  const [errored, setErrored] = useState(false)

  useEffect(() => {
    setErrored(false)
  }, [userId])

  const initials = name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  if (errored) {
    return (
      <div
        className={`flex items-center justify-center rounded-full bg-[var(--color-surface-raised)] border border-[var(--color-border-strong)] text-[var(--color-fg-muted)] font-medium select-none ${className}`}
        style={{ width: size, height: size, fontSize: size * 0.4 }}
        aria-label={name}
      >
        {initials}
      </div>
    )
  }

  return (
    <img
      src={`/api/avatar/${encodeURIComponent(userId)}`}
      alt={name}
      width={size}
      height={size}
      onError={() => setErrored(true)}
      className={`rounded-full border border-[var(--color-border-strong)] object-cover shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  )
}
