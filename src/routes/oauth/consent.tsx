/**
 * Page de consentement OAuth/OIDC.
 *
 * Affiche le nom de l’application, les scopes demandés en français,
 * et les boutons Approuver / Refuser reliés à `@better-auth/oauth-provider`.
 *
 * Contract with the plugin:
 * - POST `/api/auth/oauth2/consent` with `{ accept, oauth_query }`
 * - Response `{ redirect: true, url }` — redirect to `url`
 * - `GET /api/auth/oauth2/public-client?client_id=...` returns snake_case
 *   fields (`client_id`, `client_name`, ...)
 */

import { useState, useEffect } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Check, X } from 'lucide-react'
import { authClient } from '~/lib/auth-client'
import { describeScopeFr, parseScopes } from '~/lib/oidc'
import { KluiLogo } from '~/components/KluiLogo'
import { Avatar } from '~/components/Avatar'

export const Route = createFileRoute('/oauth/consent')({
  component: ConsentPage,
  validateSearch: (search: Record<string, unknown>) => ({
    client_id: typeof search.client_id === 'string' ? search.client_id : '',
    scope: typeof search.scope === 'string' ? search.scope : '',
    code: typeof search.code === 'string' ? search.code : '',
    claims: typeof search.claims === 'string' ? search.claims : undefined,
    oauth_query:
      typeof search.oauth_query === 'string'
        ? search.oauth_query
        : undefined,
  }),
})

interface PublicClientInfo {
  client_id: string
  client_name?: string
  client_uri?: string
  logo_uri?: string
  skip_consent?: boolean
}

function ConsentPage() {
  const navigate = useNavigate()
  const search = Route.useSearch()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState<'accept' | 'deny' | null>(null)

  const { data: session, isPending: sessionPending } =
    authClient.useSession()

  // Fetch client info from the public client endpoint (snake_case response).
  const { data: clientInfo } = useQuery({
    queryKey: ['oauth-client', search.client_id],
    queryFn: async (): Promise<PublicClientInfo | null> => {
      if (!search.client_id) return null
      const res = await fetch(
        `/api/auth/oauth2/public-client?client_id=${encodeURIComponent(search.client_id)}`,
        { credentials: 'same-origin' },
      )
      if (!res.ok) return null
      return res.json() as Promise<PublicClientInfo>
    },
    enabled: !!search.client_id,
    retry: false,
  })

  const scopes = parseScopes(search.scope)
  const clientName =
    clientInfo?.client_name ?? search.client_id ?? 'Application'

  // Redirect to login when unauthenticated — inside useEffect, not render.
  useEffect(() => {
    if (sessionPending || session) return
    const params = new URLSearchParams()
    if (search.client_id) params.set('client_id', search.client_id)
    if (search.scope) params.set('scope', search.scope)
    if (search.code) params.set('code', search.code)
    if (search.oauth_query) params.set('oauth_query', search.oauth_query)
    const consentPath = `/oauth/consent?${params.toString()}`
    params.set('redirect', consentPath)
    navigate({ to: `/login?${params.toString()}` })
  }, [sessionPending, session, navigate, search])

  if (sessionPending || !session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4">
        <p className="text-sm text-[var(--color-muted)]">Chargement…</p>
      </main>
    )
  }

  const handleConsent = async (accept: boolean) => {
    setError(null)
    setLoading(accept ? 'accept' : 'deny')
    try {
      const res = await fetch('/api/auth/oauth2/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          accept,
          oauth_query: window.location.search.slice(1),
        }),
      })

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          error?: string
          error_description?: string
          message?: string
        }
        setError(
          body.error_description ??
            body.error ??
            body.message ??
            'Erreur de consentement',
        )
        setLoading(null)
        return
      }

      const body = (await res.json()) as { redirect?: boolean; url?: string }
      if (body.url) {
        window.location.href = body.url
      } else {
        navigate({ to: '/' })
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erreur de consentement',
      )
      setLoading(null)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mb-4 flex justify-center">
            <KluiLogo height={40} showSuffix={false} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-fg)]">
            Autorisation requise
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            {clientName} demande l’accès à votre compte Klui
          </p>
        </div>

        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-4">
          {session.user && (
            <div className="flex items-center gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3">
              <Avatar
                userId={session.user.id}
                name={session.user.name}
                size={36}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[var(--color-fg)]">
                  {session.user.name}
                </p>
                <p className="truncate text-xs text-[var(--color-muted)]">
                  {session.user.email}
                </p>
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 text-sm font-medium text-[var(--color-fg)]">
              Cette application pourra :
            </p>
            <ul className="space-y-2">
              {scopes.map((scope) => (
                <li
                  key={scope}
                  className="flex items-start gap-2 text-sm text-[var(--color-fg-muted)]"
                >
                  <Check
                    size={16}
                    strokeWidth={1.5}
                    className="mt-0.5 shrink-0 text-[var(--color-fg-muted)]"
                  />
                  {describeScopeFr(scope)}
                </li>
              ))}
            </ul>
          </div>

          {error && (
            <div className="rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-raised)] px-4 py-3 text-sm text-[var(--color-fg)]">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => handleConsent(false)}
              disabled={loading !== null}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-medium text-[var(--color-fg-muted)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-fg)] disabled:opacity-50 transition-colors"
            >
              <X size={16} strokeWidth={1.5} />
              {loading === 'deny' ? 'Refus…' : 'Refuser'}
            </button>
            <button
              type="button"
              onClick={() => handleConsent(true)}
              disabled={loading !== null}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--color-fg)] px-4 py-2.5 text-sm font-medium text-[var(--color-bg)] hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              <Check size={16} strokeWidth={1.5} />
              {loading === 'accept' ? 'Approbation…' : 'Approuver'}
            </button>
          </div>
        </div>
      </div>
    </main>
  )
}
