/**
 * Page de connexion — e-mail + mot de passe avec boutons OAuth
 * conditionnels (GitHub / Discord) et lien vers l’inscription.
 *
 * Préserve les paramètres de requête (`redirect`, `client_id`, etc.)
 * pour les redirections d’autorisation OIDC.
 */

import { useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { authClient } from '~/lib/auth-client'
import { getConfig } from '~/lib/api-client'
import { safeRedirectPath } from '~/lib/oidc'
import { KluiLogo } from '~/components/KluiLogo'

export const Route = createFileRoute('/login')({
  component: LoginPage,
  validateSearch: (search: Record<string, unknown>) => search,
})

function GitHubIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  )
}

function DiscordIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M20.317 4.369a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.249a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.249.077.077 0 0 0-.079-.037 19.736 19.736 0 0 0-4.885 1.515.07.07 0 0 0-.032.027C.533 9.045-.32 13.579.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.009c.12.099.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.331c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  )
}

function LoginPage() {
  const navigate = useNavigate()
  const search = Route.useSearch()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const { data: config } = useQuery({
    queryKey: ['config'],
    queryFn: getConfig,
    staleTime: 10_000,
  })

  const showSignupLink = config
    ? config.allowSignup || !config.hasUsers
    : true

  // Preserve OIDC query params through the login flow.
  const queryString = new URLSearchParams(
    Object.entries(search).filter(([, v]) => typeof v === 'string') as [
      string,
      string,
    ][],
  ).toString()
  const loginSearch = queryString ? `?${queryString}` : ''

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const result = await authClient.signIn.email({ email, password })
      if (result.error) {
        setError(
          result.error.message ?? 'E-mail ou mot de passe incorrect',
        )
      } else {
        const redirect = safeRedirectPath(
          typeof search.redirect === 'string' ? search.redirect : null,
        )
        navigate({ to: redirect })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Échec de la connexion')
    } finally {
      setLoading(false)
    }
  }

  const handleSocialSignIn = async (provider: 'github' | 'discord') => {
    setError(null)
    setLoading(true)
    try {
      await authClient.signIn.social({
        provider,
        callbackURL: safeRedirectPath(
          typeof search.redirect === 'string' ? search.redirect : null,
        ),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Échec de la connexion')
      setLoading(false)
    }
  }

  const inputClass =
    'w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-fg)] placeholder:text-[var(--color-muted)] outline-none focus:border-[var(--color-fg-muted)] transition-colors'

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mb-4 flex justify-center">
            <KluiLogo height={40} showSuffix={false} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-fg)]">
            Klui Auth
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Connectez-vous à votre compte
          </p>
        </div>

        <form
          method="post"
          onSubmit={handleSubmit}
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-4"
        >
          {error && (
            <div className="rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-raised)] px-4 py-3 text-sm text-[var(--color-fg)]">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium text-[var(--color-fg)]"
            >
              E-mail
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              placeholder="vous@exemple.fr"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-[var(--color-fg)]"
            >
              Mot de passe
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[var(--color-fg)] px-4 py-2.5 text-sm font-medium text-[var(--color-bg)] hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {loading ? 'Connexion…' : 'Se connecter'}
          </button>

          {(config?.githubEnabled || config?.discordEnabled) && (
            <>
              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[var(--color-border)]" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-[var(--color-surface)] px-2 text-xs text-[var(--color-muted)]">
                    ou continuer avec
                  </span>
                </div>
              </div>

              <div className="flex gap-3">
                {config?.githubEnabled && (
                  <button
                    type="button"
                    onClick={() => handleSocialSignIn('github')}
                    disabled={loading}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-medium text-[var(--color-fg)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-raised)] disabled:opacity-50 transition-colors"
                  >
                    <GitHubIcon size={18} />
                    GitHub
                  </button>
                )}
                {config?.discordEnabled && (
                  <button
                    type="button"
                    onClick={() => handleSocialSignIn('discord')}
                    disabled={loading}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-medium text-[var(--color-fg)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-raised)] disabled:opacity-50 transition-colors"
                  >
                    <DiscordIcon size={18} />
                    Discord
                  </button>
                )}
              </div>
            </>
          )}
        </form>

        <div className="mt-6 text-center text-sm">
          {showSignupLink ? (
            <p className="text-[var(--color-fg-muted)]">
              Pas de compte ?{' '}
              <Link
                to="/signup"
                search={search}
                className="font-medium text-[var(--color-fg)] underline underline-offset-4 hover:opacity-80"
              >
                Créer un compte
              </Link>
            </p>
          ) : (
            <p className="text-[var(--color-muted)]">
              Les inscriptions sont désactivées par l’administrateur.
            </p>
          )}
        </div>
      </div>
    </main>
  )
}
